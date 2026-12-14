import { createHash, randomUUID } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import nodemailer from "nodemailer";
import ExcelJS from "exceljs";
import { archivo } from "./comprobantes.js";

// CU26. Mantener los bytes originales independientes del estado de cancelación.
// Las pruebas sin directorio usan el mismo contrato con almacenamiento efímero.
function huella(base64) {
  return createHash("sha256")
    .update(Buffer.from(base64, "base64"))
    .digest("hex");
}
export function abrirArchivo(directorio) {
  const simulaciones = new Map();
  const memoria = new Map();
  const leer = (id) =>
    directorio
      ? JSON.parse(readFileSync(join(directorio, id + ".json"), "utf8"))
      : memoria.get(id);
  if (directorio) {
    mkdirSync(directorio, { recursive: true, mode: 0o700 });
    for (const nombre of readdirSync(directorio)) {
      if (!/^SIM-[0-9a-f-]{36}\.json$/.test(nombre)) continue;
      const { datos } = leer(nombre.slice(0, -5));
      if (datos.id + ".json" !== nombre || !datos.simulado)
        throw Error("Archivo académico inválido");
      simulaciones.set(datos.id, datos);
    }
  }
  function guardar(datos, documentos) {
    const registro = {
      datos,
      documentos: documentos ?? leer(datos.id).documentos,
    };
    if (directorio) {
      // Reemplazo atómico. Si la escritura falla, no publicar el cambio en memoria.
      const temporal = join(directorio, randomUUID() + ".tmp");
      writeFileSync(temporal, JSON.stringify(registro), {
        flag: "wx",
        mode: 0o600,
        flush: true,
      });
      renameSync(temporal, join(directorio, datos.id + ".json"));
    } else memoria.set(datos.id, registro);
    simulaciones.set(datos.id, datos);
  }
  function obtener(id, formato) {
    const doc = leer(id).documentos[formato];
    if (!doc || huella(doc.base64) !== doc.sha256)
      throw Object.assign(new Error("Documento dañado"), { documento: true });
    return doc;
  }
  return { simulaciones, guardar, obtener };
}
export async function originales(datos) {
  const documentos = {};
  for (const formato of ["xml", "pdf"]) {
    const doc = await archivo(datos, formato);
    documentos[formato] = { ...doc, sha256: huella(doc.base64) };
  }
  return documentos;
}

// Transporte local. El borrador MIME nunca contacta con un servidor de correo.
export async function prepararCorreo(s, destino, obtener) {
  const transporte = nodemailer.createTransport({
    streamTransport: true,
    buffer: true,
    newline: "windows",
  });
  const attachments = ["pdf", "xml"].map((ext) => {
    const doc = obtener(s.id, ext);
    return {
      filename: doc.nombre,
      content: Buffer.from(doc.base64, "base64"),
      contentType: doc.mime,
    };
  });
  const { message } = await transporte.sendMail({
    from: "Abarrotec <practicas@example.invalid>",
    to: destino,
    subject: "Simulación sin validez fiscal · " + s.id,
    text:
      "Ejercicio académico sin validez fiscal. Estado actual: " +
      s.estado +
      ". Se adjuntan las copias originales de la simulación.",
    attachments,
    headers: { "X-Unsent": "1" },
  });
  return {
    nombre: s.id + ".eml",
    mime: "message/rfc822",
    base64: message.toString("base64"),
  };
}

// Reporte mensual. Las celdas de importes son numéricas y los nombres son texto.
export async function excel(filas, tipo, periodo) {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet("Facturas", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  hoja.columns = [
    ["Fecha", 22],
    ["Serie", 12],
    ["Folio", 14],
    ["Cliente", 38],
    ["Subtotal", 18],
    ["Impuestos", 18],
    ["Total", 18],
    ["Ticket", 15],
    ["Tipo", 16],
    ["Estado", 25],
    ["UUID", 42],
  ].map(([header, width]) => ({ header, width }));
  for (const f of filas)
    hoja.addRow([
      f.fecha_emision,
      f.serie,
      f.folio,
      f.cliente,
      Number(f.subtotal),
      Number(f.impuestos),
      Number(f.total),
      f.folio_venta,
      tipo,
      f.estado,
      f.uuid ?? "",
    ]);
  for (const i of [5, 6, 7]) hoja.getColumn(i).numFmt = '"$"#,##0.00';
  const cabecera = hoja.getRow(1);
  cabecera.height = 24;
  cabecera.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cabecera.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF512C85" },
  };
  cabecera.alignment = { vertical: "middle" };
  hoja.autoFilter = "A1:K1";
  const bytes = await libro.xlsx.writeBuffer();
  return {
    nombre: "facturas-" + tipo + "-" + periodo + ".xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    base64: Buffer.from(bytes).toString("base64"),
  };
}
