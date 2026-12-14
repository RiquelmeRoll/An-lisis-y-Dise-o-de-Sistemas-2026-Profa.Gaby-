import test from "node:test";
import { PNG } from "pngjs";
import ExcelJS from "exceljs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { crearApi } from "../server/api.js";
import { demo } from "../server/demo.js";
import { equipoLocal } from "../server/red.js";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

// Ejercitar HTTP real con un servidor efímero, sin depender de registros de producción.
async function servicio(t, autorizar, directorio, red) {
  const server = crearApi(demo(), autorizar, directorio, red).listen(
    0,
    "127.0.0.1",
  );
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  return async (ruta, status = 200, method = "GET", body) => {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/v1/" + ruta,
      {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
    );
    assert.equal(r.status, status);
    assert.match(r.headers.get("content-type"), /application\/json/);
    const json = await r.json();
    if (status >= 400) assert.ok(json.error.codigo);
    return json.data;
  };
}
test("CU11 alta, confirmación, cortes activos y permisos", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/red";
  const datos = { nombre_caja: "Mostrador", id_configuracion: 1 };
  const { id_caja } = await api(ruta + "/cajas", 201, "POST", datos);
  await api(ruta + "/cajas", 409, "POST", datos);
  await api(ruta + "/cajas/1", 409, "PUT", { activa: false, confirmado: true });
  await api(ruta + "/cajas/" + id_caja, 422, "PUT", { activa: false });
  await api(ruta + "/cajas/" + id_caja, 200, "PUT", {
    activa: false,
    confirmado: true,
  });
  assert.equal((await api("configuracion/cajas")).length, 2);
  await api(ruta + "/cajas/" + id_caja, 200, "PUT", {
    activa: true,
    confirmado: true,
  });
  assert.equal((await api("configuracion/cajas")).length, 3);
  const sinPermiso = await servicio(t, () => false);
  await sinPermiso(ruta, 403);
  await sinPermiso(ruta + "/cajas", 403, "POST", datos);
});
test("CU11 dos servidores: validar, conservar configuración y bloquear al perder red", async (t) => {
  const ruta = "configuracion/red";
  const clave = randomUUID();
  const local = equipoLocal({ clave });
  const repo = demo();
  const servidor = crearApi(repo, undefined, undefined, local).listen(
    0,
    "127.0.0.1",
  );
  await once(servidor, "listening");
  t.after(() => servidor.close());
  const principal = "http://127.0.0.1:" + servidor.address().port;
  const directorio = mkdtempSync(join(tmpdir(), "abarrotec-red-"));
  t.after(() => rmSync(directorio, { recursive: true }));
  const opciones = { directorio, principal, clave };
  const secundaria = await servicio(
    t,
    undefined,
    undefined,
    equipoLocal(opciones),
  );
  const datos = {
    rol: "adicional",
    id_caja: 2,
    direccion: principal,
    confirmado: true,
  };
  await secundaria(ruta, 409, "PUT", datos);
  local.guardar({ rol: "principal", id_caja: 1 });
  await secundaria(ruta + "/probar", 200, "POST", datos);
  await secundaria(ruta, 422, "PUT", { ...datos, confirmado: false });
  await secundaria(ruta, 200, "PUT", datos);
  await secundaria(ruta, 409, "PUT", {
    ...datos,
    direccion: "http://otra.invalid",
  });
  assert.equal(equipoLocal(opciones).actual().direccion, principal);
  assert.equal((await secundaria(ruta + "/estado/2")).operable, true);
  assert.equal((await secundaria(ruta + "/estado/1")).operable, false);
  const cobrar = "configuracion/cajas/2/evaluar";
  const pago = { id_forma_pago: 1, importe: "25.00" };
  assert.equal(
    (await secundaria(cobrar, 200, "POST", pago)).venta_permitida,
    true,
  );
  repo.identidad = async () => "otra-base";
  assert.equal(
    (await secundaria(ruta + "/estado/2")).codigo,
    "PRINCIPAL_INVALIDA",
  );
  repo.identidad = async () => {
    throw Error("sin datos");
  };
  assert.equal(
    (await secundaria(ruta + "/estado/2")).codigo,
    "DATOS_NO_DISPONIBLES",
  );
  await new Promise((resolve) => servidor.close(resolve));
  assert.equal(
    (await secundaria(ruta + "/estado/2")).codigo,
    "PRINCIPAL_INACCESIBLE",
  );
  assert.equal(
    (await secundaria(cobrar, 409, "POST", pago)).venta_permitida,
    false,
  );
});
test("Administración de Clientes exige autorización del servidor", async (t) => {
  const api = await servicio(t, () => false);
  await api("clientes/exportar", 403);
  await api("clientes/retirados", 403);
  await api("clientes/1/compras", 403);
  await api("clientes/1/compras/410", 403);
  await api("clientes/1/baja", 403, "POST", {
    confirmado: true,
    rol: "ADMINISTRADOR",
  });
  await api("clientes/1/credito", 403, "PUT", {
    tiene_credito_autorizado: true,
    limite_credito: "20.00",
  });
});
test("CU4 conserva tickets y excluye al retirado de edición y exportación", async (t) => {
  const api = await servicio(t);
  await api("clientes/1/baja", 422, "POST", { confirmado: false });
  const lista = await api("clientes");
  const compras = await api("clientes/1/compras");
  await api("clientes/1/baja", 200, "POST", { confirmado: true });
  assert.deepEqual(await api("clientes/1/compras"), compras);
  const ticket = await api("clientes/1/compras/410");
  assert.equal(ticket.conceptos.length, 2);
  assert.equal(ticket.total, compras[0].total);
  await api("clientes/2/compras/410", 404);
  await api("clientes/1/compras/0", 422);
  assert.equal((await api("clientes/retirados"))[0].id_cliente, 1);
  assert.equal((await api("clientes")).length, lista.length - 1);
  await api("clientes/1", 404, "PUT", lista[0]);
  await api("clientes/1/fiscal", 404);
  assert.equal(
    (await api("clientes/exportar")).csv.includes(lista[0].correo_electronico),
    false,
  );
});
test("Crédito protege el saldo y evita la baja si hay deuda", async (t) => {
  const api = await servicio(t);
  const r = "clientes/2/credito";
  const datos = {
    tiene_credito_autorizado: true,
    limite_credito: "100.00",
    saldo_actual: 0,
  };
  await api(r, 409, "PUT", datos);
  await api(r, 422, "PUT", { ...datos, limite_credito: "-1" });
  const c = await api(r, 200, "PUT", { ...datos, limite_credito: "250.05" });
  assert.equal(c.disponible, "125.05");
  assert.equal(c.saldo_actual, "125.00");
  await api("clientes/2/baja", 409, "POST", { confirmado: true });
  assert.equal(
    (await api(r, 200, "PUT", { tiene_credito_autorizado: false })).disponible,
    "0.00",
  );
});
test("CU8 CSV conserva texto, escapa fórmulas y excluye notas", async (t) => {
  const api = await servicio(t);
  const [c] = await api("clientes");
  await api("clientes/1", 200, "PUT", {
    ...c,
    apellidos: 'Ríos, "Sur"',
    domicilio1: "=1+2",
    notas: "NO_EXPORTAR",
  });
  const { csv, cantidad } = await api("clientes/exportar");
  assert.equal(cantidad, 4);
  assert.ok(csv.includes('"Ríos, ""Sur"""'));
  assert.ok(csv.includes("'=1+2"));
  assert.ok(!csv.includes("NO_EXPORTAR"));
});
// Compartir datos fiscales sin alterar el registro general ni otros receptores.
test("CU7 valida RFC, conserva ceros del CP y aísla clientes", async (t) => {
  const api = await servicio(t);
  const ruta = "clientes/1/fiscal";
  const otroReceptor = await api("clientes/2/fiscal");
  const datos = {
    rfc: "abc123456789",
    razon_social: "Pruebas",
    regimen_fiscal: "601",
    uso_cfdi: "G03",
    codigo_postal_fiscal: "01000",
  };
  await api(ruta, 422, "PUT", { ...datos, rfc: "abc12345-789" });
  await api(ruta, 422, "PUT", { ...datos, codigo_postal_fiscal: "1000" });
  await api(ruta, 200, "PUT", datos);
  assert.deepEqual(await api(ruta), { ...datos, rfc: "ABC123456789" });
  assert.deepEqual(await api("clientes/2/fiscal"), otroReceptor);
  assert.deepEqual(await api("clientes/3/fiscal"), {});
  await api("clientes/999/fiscal", 404, "PUT", datos);
  assert.equal((await api("clientes/1/compras"))[0].folio, 410);
  assert.deepEqual(await api("clientes/4/compras"), []);
});
test("CU14 guarda encabezado y pie y excluye rutas locales", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/1/ticket";
  await api(ruta, 422, "PUT", { nombre_negocio_ticket: "  " });
  await api(ruta, 200, "PUT", {
    nombre_negocio_ticket: " Mi tienda ",
    mensaje_final: "Hasta pronto",
    logo_ruta: "privada",
  });
  const ticket = await api(ruta);
  assert.equal(ticket.nombre_negocio_ticket, "Mi tienda");
  assert.equal(ticket.mensaje_final, "Hasta pronto");
  assert.equal(ticket.logo_ruta, undefined);
});
test("CU14 valida el PNG y las opciones antes de sustituir el diseño", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/1/ticket";
  const png = PNG.sync.write({
    width: 2,
    height: 1,
    data: Buffer.from([255, 0, 0, 255, 0, 0, 255, 255]),
  });
  const datos = {
    nombre_negocio_ticket: "Tienda",
    lineas_arriba: 3,
    imprimir_datos_cliente: true,
    logo: "data:image/png;base64," + png.toString("base64"),
  };
  await api(ruta, 200, "PUT", datos);
  await api(ruta, 422, "PUT", {
    ...datos,
    logo: "data:image/png;base64,ZmFsc28=",
  });
  await api(ruta, 422, "PUT", { ...datos, lineas_arriba: -1 });
  const actual = await api(ruta);
  assert.equal(actual.imprimir_datos_cliente, true);
  assert.equal(actual.lineas_arriba, 3);
  assert.equal(actual.logo, datos.logo);
  assert.equal(
    (await api(ruta, 200, "PUT", { ...datos, logo: null })).logo,
    null,
  );
  await (
    await servicio(t, () => false)
  )(ruta, 403, "PUT", datos);
});
test("MCl_RN1 rechaza espacios y protege el saldo tanto en alta como en edición", async (t) => {
  const api = await servicio(t);
  const cliente = {
    nombres: "Sol",
    apellidos: "Luna",
    domicilio1: "Centro",
    telefono: "5555555555",
    correo_electronico: "sol@example.org",
    saldo_actual: 100,
  };
  for (const k of Object.keys(cliente).slice(0, 5))
    await api("clientes", 422, "POST", { ...cliente, [k]: "  " });
  const nuevo = await api("clientes", 201, "POST", cliente);
  assert.equal(nuevo.saldo_actual, undefined);
  const editado = await api("clientes/" + nuevo.id_cliente, 200, "PUT", {
    ...cliente,
    version: nuevo.version,
    nombres: "Mar",
  });
  assert.equal(editado.nombres, "Mar");
  await api("clientes/999", 404, "PUT", nuevo);
});
test("CU3 rechaza escrituras sin versión o con una ficha obsoleta", async (t) => {
  const api = await servicio(t);
  const [inicial] = await api("clientes");
  const ruta = "clientes/1";
  await api(ruta, 428, "PUT", { ...inicial, version: undefined });
  const modificado = await api(ruta, 200, "PUT", {
    ...inicial,
    telefono: "5511111111",
  });
  assert.notEqual(modificado.version, inicial.version);
  await api(ruta, 409, "PUT", { ...inicial, notas: "Edición posterior" });
  assert.deepEqual((await api("clientes"))[0], modificado);
});
test("Configuración rechaza pagos ajenos y conserva el cambio válido", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/1";
  const c = await api(ruta);
  c.pagos[0].habilitada = false;
  await api(ruta, 200, "PUT", c);
  c.pagos[0].id_forma_pago = 999;
  await api(ruta, 422, "PUT", c);
  assert.equal((await api(ruta)).pagos[0].habilitada, false);
});
test("Simulación individual exige ficha, comprueba titular y libera el ticket al cancelar", async (t) => {
  const api = await servicio(t);
  const ruta = "facturacion/simulaciones";
  const entrada = {
    tipo: "por_venta",
    id_cliente: 2,
    folios: [411],
    total: "0.01",
  };
  await api(ruta, 422, "POST", { ...entrada, id_cliente: 1 });
  await api(ruta, 422, "POST", { ...entrada, folios: [410] });
  await api("clientes/1/fiscal", 200, "PUT", {
    rfc: "ABC123456789",
    razon_social: "Prueba",
    regimen_fiscal: "601",
    uso_cfdi: "G03",
    codigo_postal_fiscal: "01000",
  });
  await api(ruta, 422, "POST", { ...entrada, id_cliente: 1 });
  const sim = await api(ruta, 201, "POST", entrada);
  assert.match(sim.id, /^SIM-/);
  assert.equal(sim.total, "116.00");
  await api(ruta, 409, "POST", { tipo: "global", folios: [411, 502] });
  const cancelar = ruta + "/" + sim.id + "/cancelacion";
  await api(cancelar, 422, "POST", { motivo: "01" });
  await api(cancelar, 422, "POST", { motivo: "05" });
  await api(cancelar, 200, "POST", { motivo: "02" });
  await api(ruta, 201, "POST", entrada);
  assert.equal((await api(ruta))[1].estado, "cancelada");
});
test("La simulación global suma centavos exactos y no acepta duplicados", async (t) => {
  const api = await servicio(t);
  const ruta = "facturacion/simulaciones";
  await api(ruta, 422, "POST", { tipo: "global", folios: [501, 501] });
  const sim = await api(ruta, 201, "POST", {
    tipo: "global",
    folios: [501, 502],
  });
  assert.equal(sim.total, "60.15");
  await api(ruta, 409, "POST", { tipo: "global", folios: [502] });
});
test("CU22 y CU26 validan el periodo y generan copias académicas", async (t) => {
  const api = await servicio(t);
  const ruta = "facturacion/simulaciones";
  const hoy = new Date();
  const fecha = [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0"),
  ].join("-");
  const buscar = ruta + "/tickets?frecuencia=";
  await api(buscar + "diaria&fecha=2025-02-29", 422);
  assert.deepEqual((await api(buscar + "semanal&fecha=2026-01-01")).periodo, {
    frecuencia: "semanal",
    desde: "2025-12-29",
    hasta: "2026-01-05",
  });
  assert.equal(
    (await api(buscar + "mensual&fecha=2024-02-29")).periodo.hasta,
    "2024-03-01",
  );
  const lista = buscar + "diaria&fecha=" + fecha;
  assert.equal((await api(lista)).tickets.length, 3);
  const datos = {
    tipo: "global",
    folios: [501, 502],
    frecuencia: "diaria",
    fecha,
  };
  await api(ruta, 422, "POST", { ...datos, fecha: "2001-01-01" });
  const s = await api(ruta, 201, "POST", datos);
  assert.equal(s.conceptos.length, 2);
  assert.equal((await api(lista)).tickets.length, 1);
  const url = ruta + "/" + s.id + "/archivo/";
  const xml = Buffer.from((await api(url + "xml")).base64, "base64").toString();
  assert.match(xml, /Jabón &amp; limón/);
  assert.match(xml, /total="60.15"/);
  assert.match(xml, /SIN VALIDEZ FISCAL/);
  const pdf = Buffer.from((await api(url + "pdf")).base64, "base64");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.toString("latin1").includes("%%EOF"));
  await api(url + "zip", 422);
  await api(ruta + "/" + s.id + "/cancelacion", 200, "POST", { motivo: "02" });
  assert.equal((await api(lista)).tickets.length, 3);
});
test("CU16 saldo por caja, umbral inclusivo y confirmación", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/cajas/1";
  const regla = {
    accion: "alertar",
    monto: "1500",
    mensaje: "Haz un retiro",
    redondeo: null,
  };
  await api(ruta, 422, "PUT", { ...regla, monto: "0" });
  const aviso = await api(ruta, 200, "PUT", regla);
  assert.equal(aviso.alerta, true);
  assert.equal(aviso.venta_permitida, true);
  assert.equal(aviso.aviso, regla.mensaje);
  regla.accion = "bloquear";
  await api(ruta, 422, "PUT", regla);
  const bloqueo = await api(ruta, 200, "PUT", { ...regla, confirmado: true });
  assert.equal(bloqueo.venta_permitida, false);
  assert.equal((await api("configuracion/cajas/2")).venta_permitida, true);
  assert.equal((await api("configuracion/cajas/2")).accion, "bloquear");
  await api("configuracion/cajas/3", 404);
});
test("CU19 solo ajusta los medios elegidos y respeta centavos y empates", async (t) => {
  const api = await servicio(t);
  const ruta = "configuracion/cajas/1";
  const guardar = (direccion, unidad = 50, status = 200) =>
    api(ruta, status, "PUT", {
      accion: "desactivado",
      confirmado: true,
      redondeo: { unidad, direccion, medios: [1] },
    });
  const cobrar = (importe, id_forma_pago = 1, status = 200) =>
    api(ruta + "/evaluar", status, "POST", { importe, id_forma_pago });
  await guardar("cliente", 0, 422);
  await guardar("cliente");
  assert.equal((await cobrar("10.49")).cobro.total, "10.00");
  assert.equal((await cobrar("10.49", 2)).cobro.ajuste, "0.00");
  await cobrar("10.49", 4, 422);
  await guardar("negocio");
  assert.equal((await cobrar("10.01")).cobro.total, "10.50");
  assert.equal((await cobrar("10.50")).cobro.total, "10.50");
  await guardar("cercano");
  assert.equal((await cobrar("10.25")).cobro.total, "10.50");
  assert.equal((await cobrar("10.24")).cobro.total, "10.00");
});
test("CU26 recupera los originales y prepara adjuntos sin volver a emitir", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "abarrotec-archivo-"));
  t.after(() => rmSync(dir, { recursive: true }));
  const api = await servicio(t, undefined, dir);
  const base = "facturacion/simulaciones";
  const s = await api(base, 201, "POST", {
    tipo: "global",
    folios: [501, 502],
  });
  const url = base + "/" + s.id;
  const xml = await api(url + "/archivo/xml");
  const pdf = await api(url + "/archivo/pdf");
  await api(url + "/correo", 422, "POST", {
    destino: "invalido",
    confirmado: true,
  });
  await api(url + "/correo", 422, "POST", { destino: "prueba@example.org" });
  const recarga = await servicio(t, undefined, dir);
  await recarga(base, 409, "POST", { tipo: "global", folios: [501] });
  await recarga(url + "/cancelacion", 200, "POST", { motivo: "02" });
  const correo = await recarga(url + "/correo", 200, "POST", {
    destino: "prueba@example.org",
    confirmado: true,
  });
  const mensaje = Buffer.from(correo.base64, "base64").toString();
  assert.match(mensaje, /To: prueba@example.org/);
  for (const doc of [pdf, xml])
    assert.ok(mensaje.replace(/\s/g, "").includes(doc.base64));
  const otra = await servicio(t, undefined, dir);
  const lista = await otra(base);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].estado, "cancelada");
  assert.equal(lista[0].ultima_preparacion, correo.ultima_preparacion);
  assert.deepEqual(await otra(url + "/archivo/xml"), xml);
  assert.deepEqual(await otra(url + "/archivo/pdf"), pdf);
});
test("CU25 exporta el resultado filtrado con montos numéricos", async (t) => {
  const api = await servicio(t);
  const hoy = new Date();
  const ruta =
    "facturacion/facturas?tipo=por_venta&periodo=" +
    hoy.getFullYear() +
    "-" +
    String(hoy.getMonth() + 1).padStart(2, "0") +
    "&estado=vigente&busqueda=lucia";
  assert.equal((await api(ruta)).length, 1);
  const datos = await api(ruta + "&formato=xlsx");
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(Buffer.from(datos.base64, "base64"));
  const hoja = libro.worksheets[0];
  assert.equal(hoja.rowCount, 2);
  assert.equal(hoja.getCell("D2").value, "Lucía Vega");
  assert.equal(hoja.getCell("G2").value, 116);
  await (
    await servicio(t, () => false)
  )(ruta + "&formato=xlsx", 403);
});
test("Facturas separa globales de ventas y valida el mes", async (t) => {
  const api = await servicio(t);
  const d = new Date();
  const ruta =
    "facturacion/facturas?periodo=" +
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "&tipo=";
  assert.equal((await api(ruta + "global")).length, 1);
  assert.equal((await api(ruta + "por_venta")).length, 3);
  await api("facturacion/facturas?periodo=2026-13&tipo=global", 422);
});
