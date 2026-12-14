import PDFDocument from "pdfkit";
import { once } from "node:events";

// El intervalo es [desde, hasta). Se opera sobre fechas de calendario sin
// convertir las horas locales de DATETIME a la zona del navegador.
export function intervalo(frecuencia, fecha) {
  if (typeof fecha !== "string" || !/^[1-9]\d{3}-\d\d-\d\d$/.test(fecha))
    return null;
  const d = new Date(fecha + "T00:00:00Z");
  const dia = () => d.toISOString().slice(0, 10);
  if (
    !Number.isFinite(+d) ||
    dia() !== fecha ||
    !["diaria", "semanal", "mensual"].includes(frecuencia)
  )
    return null;
  if (frecuencia === "semanal")
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (frecuencia === "mensual") d.setUTCDate(1);
  const desde = dia();
  if (frecuencia === "mensual") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCDate(d.getUTCDate() + (frecuencia === "diaria" ? 1 : 7));
  if (d.getUTCFullYear() > 9999 || desde < "1000-01-01") return null;
  return { frecuencia, desde, hasta: dia() };
}

// El formato académico no usa el esquema ni los sellos de un CFDI.
const aviso = "SIMULACIÓN ACADÉMICA · SIN VALIDEZ FISCAL";
function escapar(valor) {
  return String(valor)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function atributos(datos) {
  return Object.entries(datos)
    .map(([k, v]) => k + '="' + escapar(v) + '"')
    .join(" ");
}
function xml(s) {
  const { id, tipo, fecha, estado, receptor, total } = s;
  return Buffer.from(
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      "<Simulacion " +
        atributos({
          id,
          tipo,
          fecha,
          estado,
          receptor,
          total,
          moneda: "MXN",
          aviso,
        }) +
        ">",
      ...(s.periodo ? ["  <Periodo " + atributos(s.periodo) + "/>"] : []),
      ...s.folios.map((f) => '  <Ticket folio="' + f + '"/>'),
      ...s.conceptos.map((c) => "  <Concepto " + atributos(c) + "/>"),
      ...(s.motivo
        ? [
            "  <Cancelacion " +
              atributos({
                motivo: s.motivo,
                sustitucion: s.uuid_sustitucion ?? "",
              }) +
              "/>",
          ]
        : []),
      "</Simulacion>",
    ].join("\n"),
    "utf8",
  );
}

// Repetir la advertencia y la cabecera cuando el detalle ocupa varias páginas.
async function pdf(s) {
  const doc = new PDFDocument({
    size: "LETTER",
    margin: 44,
    info: { Title: "Abarrotec · " + s.id },
  });
  const partes = [];
  doc.on("data", (chunk) => partes.push(chunk));
  const fin = once(doc, "end");
  function cabecera() {
    doc
      .fillColor("#512c85")
      .font("Helvetica-Bold")
      .fontSize(17)
      .text(
        "Abarrotec   /   " + (s.tipo === "global" ? "Global" : "Individual"),
      );
    doc.fontSize(11).text(aviso).moveDown(0.5);
    doc
      .font("Helvetica")
      .fillColor("#283348")
      .fontSize(10)
      .text(s.id + "   ·   " + s.estado.toUpperCase());
    doc
      .text("Emisión: " + s.fecha + "   ·   Moneda: MXN")
      .text("Receptor: " + s.receptor);
    if (s.periodo)
      doc.text(
        "Periodo " +
          s.periodo.frecuencia +
          " desde " +
          s.periodo.desde +
          " hasta " +
          s.periodo.hasta +
          " (exclusivo)",
      );
    if (s.motivo)
      doc.text("Cancelación: " + s.motivo + "  " + (s.uuid_sustitucion ?? ""));
    doc.moveDown();
    fila(
      ["Ticket", "Producto", "Cantidad", "P. unitario", "IVA %", "Importe"],
      true,
    );
  }
  function fila(valores, titulo = false) {
    const y = doc.y;
    const anchos = [63, 168, 70, 80, 53, 90];
    let x = 44,
      alto = 16;
    doc.font(titulo ? "Helvetica-Bold" : "Helvetica").fontSize(9);
    valores.forEach((v, i) => {
      const opts = { width: anchos[i] - 5, align: i < 2 ? "left" : "right" };
      doc.text(String(v), x, y, opts);
      alto = Math.max(alto, doc.y - y + 6);
      x += anchos[i];
    });
    doc.text("", 44, y + alto);
  }
  cabecera();
  for (const c of s.conceptos) {
    if (doc.y > 635) {
      doc.addPage();
      cabecera();
    }
    fila([
      c.folio,
      c.descripcion,
      c.cantidad,
      c.precio_unitario,
      c.tasa_iva,
      c.importe,
    ]);
  }
  doc
    .font("Helvetica-Bold")
    .fontSize(14)
    .fillColor("#512c85")
    .text("Total: $" + s.total + " MXN", 44, doc.y + 10, {
      width: 524,
      align: "right",
    });
  doc.end();
  await fin;
  return Buffer.concat(partes);
}

// JSON conserva el contrato entre módulos incluso para los archivos binarios.
export async function archivo(s, formato) {
  const bytes = formato === "pdf" ? await pdf(s) : xml(s);
  return {
    nombre: s.id + "." + formato,
    mime: "application/" + formato,
    base64: bytes.toString("base64"),
  };
}
