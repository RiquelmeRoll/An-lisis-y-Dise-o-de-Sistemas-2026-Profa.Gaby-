import express from "express";
import { logotipos } from "./logotipos.js";
import { registrarRed, equipoLocal } from "./red.js";
import { registrarClientes, versionar } from "./clientes.js";
import { registrarCajas } from "./cajas.js";
import { intervalo } from "./comprobantes.js";
import {
  abrirArchivo,
  originales,
  prepararCorreo,
  excel,
} from "./archivoFiscal.js";
import { randomUUID } from "node:crypto";

// Los módulos comparten el contrato HTTP. El adaptador decide dónde persistir.
export function crearApi(
  repo,
  autorizar = () => repo.modo === "demo",
  directorio,
  red = equipoLocal({ demo: repo.modo === "demo" }),
  carpetaLogos,
) {
  const app = express();
  const logos = logotipos(carpetaLogos);
  app.disable("x-powered-by");
  app.put("/api/v1/configuracion/:id/ticket", express.json({ limit: "420kb" }));
  app.use(express.json({ limit: "32kb" }));
  const api = express.Router();
  app.use("/api/v1", api);
  const responder = (res, data) => res.json({ data, modo: repo.modo });
  const estadoRed = registrarRed(
    api,
    repo,
    autorizar,
    responder,
    identificador,
    ausente,
    red,
  );
  registrarCajas(api, repo, responder, identificador, ausente, estadoRed);
  registrarClientes(api, repo, autorizar, responder, identificador, ausente);
  api.get("/clientes", async (req, res) =>
    responder(res, (await repo.clientes()).map(versionar)),
  );
  // La lista blanca impide que una edición de contacto cambie saldos o permisos.
  const campos = {
    nombres: 100,
    apellidos: 100,
    domicilio1: 150,
    telefono: 20,
    correo_electronico: 150,
    domicilio2: 150,
    colonia: 80,
    municipio: 80,
    estado_geografico: 60,
    codigo_postal: 5,
    notas: 255,
  };
  async function guardar(req, res) {
    const id =
      req.params.id === undefined ? null : identificador(req.params.id);
    const datos = {};
    for (const [campo, max] of Object.entries(campos)) {
      const valor = req.body?.[campo] ?? "";
      validar(typeof valor === "string" && valor.trim().length <= max, campo);
      datos[campo] = valor.trim() || null;
    }
    for (const campo of [
      "nombres",
      "apellidos",
      "domicilio1",
      "telefono",
      "correo_electronico",
    ])
      validar(datos[campo], campo);
    validar(/^\d{10}$/.test(datos.telefono), "telefono");
    validar(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo_electronico),
      "correo_electronico",
    );
    validar(
      !datos.codigo_postal || /^\d{5}$/.test(datos.codigo_postal),
      "codigo_postal",
    );
    if (id && !req.body.version)
      return res.status(428).json({ error: { codigo: "VERSION_REQUERIDA" } });
    const cliente = await repo.guardar(id, datos, req.body.version);
    if (!cliente) return ausente(res);
    responder(res.status(id ? 200 : 201), versionar(cliente));
  }
  api.post("/clientes", guardar);
  api.put("/clientes/:id", guardar);
  // CU5 y CU7. El perfil fiscal pertenece a Clientes y se reutiliza en Facturación.
  api.get("/clientes/:id/compras", async (req, res) => {
    const autorizado = (await autorizar(req, "clientes.historial")) === true;
    if (!autorizado)
      return res.status(403).json({ error: { codigo: "SIN_PERMISO" } });
    const compras = await repo.compras(identificador(req.params.id), true);
    return compras ? responder(res, compras) : ausente(res);
  });
  api.get("/clientes/:id/fiscal", async (req, res) => {
    const ficha = await repo.fiscal(identificador(req.params.id));
    return ficha ? responder(res, ficha) : ausente(res);
  });
  api.put("/clientes/:id/fiscal", async (req, res) => {
    const id = identificador(req.params.id);
    const validarTexto = lector(req.body);
    const rfc = validarTexto("rfc", 13).toUpperCase();
    const codigo = validarTexto("codigo_postal_fiscal", 5);
    validar(/^[A-Z0-9]{12,13}$/.test(rfc), "rfc");
    validar(/^\d{5}$/.test(codigo), "codigo_postal_fiscal");
    const datos = {
      rfc,
      codigo_postal_fiscal: codigo,
      razon_social: validarTexto("razon_social", 150),
      regimen_fiscal: validarTexto("regimen_fiscal", 5),
      uso_cfdi: validarTexto("uso_cfdi", 5).toUpperCase(),
    };
    return (await repo.guardarFiscal(id, datos))
      ? responder(res, datos)
      : ausente(res);
  });
  // CU14. Ventas recupera el diseño en JSON sin recibir rutas del servidor.
  api.get("/configuracion/:id/ticket", async (req, res) => {
    const ticket = await repo.ticket(identificador(req.params.id));
    return ticket
      ? responder(res, await logos.presentar(ticket))
      : ausente(res);
  });
  api.put("/configuracion/:id/ticket", async (req, res) => {
    if ((await autorizar(req, "configuracion.ticket")) !== true)
      return res.status(403).json({ error: { codigo: "SIN_PERMISO" } });
    const id = identificador(req.params.id);
    const texto = lector(req.body);
    const datos = {
      nombre_negocio_ticket: texto("nombre_negocio_ticket", 120),
      direccion_ticket: texto("direccion_ticket", 200, false),
      telefono_ticket: texto("telefono_ticket", 20, false),
      mensaje_final: texto("mensaje_final", 255, false),
    };
    if (req.body.rfc_ticket !== undefined)
      datos.rfc_ticket = texto("rfc_ticket", 13, false).toUpperCase();
    for (const k of ["lineas_arriba", "lineas_abajo"])
      if (req.body[k] !== undefined) {
        validar(
          Number.isInteger(req.body[k]) &&
            req.body[k] >= 0 &&
            req.body[k] <= 10,
          k,
        );
        datos[k] = req.body[k];
      }
    for (const k of [
      "incluir_precio_unitario",
      "descripcion_completa",
      "imprimir_datos_cliente",
    ])
      if (req.body[k] !== undefined) {
        validar(typeof req.body[k] === "boolean", k);
        datos[k] = req.body[k];
      }
    if (!(await repo.ticket(id))) return ausente(res);
    if (req.body.logo !== undefined)
      datos.logo_ruta = await logos.guardar(req.body.logo);
    if (!(await repo.guardarTicket(id, datos))) return ausente(res);
    responder(res, await logos.presentar(await repo.ticket(id)));
  });
  api.get("/configuracion/:id", async (req, res) => {
    const config = await repo.config(identificador(req.params.id));
    return config ? responder(res, config) : ausente(res);
  });
  api.put("/configuracion/:id", async (req, res) => {
    const id = identificador(req.params.id);
    const {
      iva_tasa_default: iva,
      precios_incluyen_iva: incluye,
      pagos,
    } = req.body ?? {};
    validar(
      typeof iva === "string" && /^\d{1,3}(\.\d{1,2})?$/.test(iva),
      "iva_tasa_default",
    );
    validar(typeof incluye === "boolean", "precios_incluyen_iva");
    validar(
      Array.isArray(pagos) &&
        pagos.every(
          (p) =>
            Number.isInteger(p?.id_forma_pago) &&
            typeof p.habilitada === "boolean",
        ),
      "pagos",
    );
    // Rechazar identificadores de otras tiendas y listas parciales o duplicadas.
    const actual = await repo.config(id);
    if (!actual) return ausente(res);
    const ids = new Set(pagos.map((p) => p.id_forma_pago));
    validar(
      pagos.length === actual.pagos.length &&
        actual.pagos.every((p) => ids.has(p.id_forma_pago)),
      "pagos",
    );
    await repo.actualizar(id, iva, incluye, pagos);
    responder(res, await repo.config(id));
  });
  const { simulaciones, guardar: archivar, obtener } = abrirArchivo(directorio);
  const base = "/facturacion/simulaciones";
  api.get(base + "/tickets", async (req, res) => {
    const periodo = intervalo(req.query.frecuencia, req.query.fecha);
    validar(periodo, "periodo");
    const ventas = await repo.elegibles(null, periodo);
    const ocupados = new Set(
      [...simulaciones.values()]
        .filter((s) => s.estado === "vigente")
        .flatMap((s) => s.folios),
    );
    const tickets = ventas
      .filter((v) => !ocupados.has(v.folio))
      .map(({ folio, fecha_hora_pago, total }) => ({
        folio,
        fecha_hora_pago,
        total,
      }));
    responder(res, { periodo, tickets });
  });
  api.get(base + "/:id/archivo/:formato", async (req, res) => {
    const s = simulaciones.get(req.params.id);
    if (!s) return ausente(res);
    validar(["pdf", "xml"].includes(req.params.formato), "formato");
    res.set("Cache-Control", "no-store");
    responder(res, obtener(s.id, req.params.formato));
  });
  api.post(base + "/:id/correo", async (req, res) => {
    const s = simulaciones.get(req.params.id);
    if (!s) return ausente(res);
    const destino = req.body?.destino;
    validar(
      typeof destino === "string" &&
        destino.length <= 254 &&
        /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(destino),
      "destino",
    );
    validar(req.body.confirmado === true, "confirmacion");
    const borrador = await prepararCorreo(s, destino, obtener);
    const actual = simulaciones.get(s.id);
    if (actual.estado !== s.estado)
      return res.status(409).json({ error: { codigo: "ESTADO_MODIFICADO" } });
    const ultima_preparacion = new Date().toISOString();
    archivar({ ...actual, ultima_preparacion });
    res.set("Cache-Control", "no-store");
    responder(res, { ...borrador, ultima_preparacion });
  });
  api.get(base, (_req, res) =>
    responder(
      res,
      [...simulaciones.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)),
    ),
  );
  api.post(base, async (req, res) => {
    const { tipo, folios, id_cliente } = req.body ?? {};
    validar(["por_venta", "global"].includes(tipo), "tipo");
    validar(
      Array.isArray(folios) &&
        folios.length > 0 &&
        folios.length <= 100 &&
        folios.every((n) => Number.isInteger(n) && n > 0 && n <= 2147483647) &&
        new Set(folios).size === folios.length &&
        (tipo === "global" || folios.length === 1),
      "folios",
    );
    let receptor = "Público en general";
    if (tipo === "por_venta") {
      validar(
        Number.isInteger(id_cliente) &&
          id_cliente > 0 &&
          id_cliente <= 2147483647,
        "id_cliente",
      );
      const ficha = await repo.fiscal(id_cliente);
      validar(ficha?.rfc, "datos_fiscales_del_cliente");
      receptor = ficha.razon_social;
    }
    // Mantener el contrato anterior de selección manual sin periodo.
    let periodo = null;
    if (req.body.fecha !== undefined || req.body.frecuencia !== undefined) {
      periodo = intervalo(req.body.frecuencia, req.body.fecha);
      validar(tipo === "global" && periodo, "periodo");
    }
    const ventas = await repo.elegibles(folios, periodo);
    validar(ventas.length === folios.length, "tickets_cobrados_sin_factura");
    if (tipo === "por_venta")
      validar(
        ventas[0].id_cliente === null || ventas[0].id_cliente === id_cliente,
        "cliente_del_ticket",
      );
    // Los totales DECIMAL de Ventas son la única fuente de importes.
    validar(
      ventas.every((v) => v.conceptos.length > 0),
      "tickets_sin_detalle",
    );
    const cents = ventas.reduce(
      (sum, v) => sum + BigInt(v.total.replace(".", "")),
      0n,
    );
    const comprobante = {
      id: "SIM-" + randomUUID(),
      simulado: true,
      periodo,
      conceptos: ventas.flatMap((v) => v.conceptos),
      tipo,
      folios,
      receptor,
      id_cliente: tipo === "por_venta" ? id_cliente : null,
      fecha: new Date().toISOString(),
      total: cents / 100n + "." + String(cents % 100n).padStart(2, "0"),
      estado: "vigente",
    };
    const documentos = await originales(comprobante);
    // Volver a verificar tras generar el PDF, antes de reservar los folios.
    for (const s of simulaciones.values()) {
      if (s.estado === "vigente" && s.folios.some((f) => folios.includes(f)))
        return res
          .status(409)
          .json({ error: { codigo: "TICKET_YA_SIMULADO" } });
    }
    archivar(comprobante, documentos);
    responder(res.status(201), comprobante);
  });
  // MF_RN4. La cancelación académica solo acepta IDs emitidos por este simulador.
  api.post(base + "/:id/cancelacion", (req, res) => {
    const actual = simulaciones.get(req.params.id);
    if (!actual) return ausente(res);
    const { motivo, uuid_sustitucion } = req.body ?? {};
    validar(["01", "02", "03", "04"].includes(motivo), "motivo");
    if (motivo === "01")
      validar(
        typeof uuid_sustitucion === "string" &&
          /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(
            uuid_sustitucion,
          ) &&
          uuid_sustitucion.toLowerCase() !== actual.id.slice(4),
        "uuid_sustitucion",
      );
    validar(actual.estado === "vigente", "estado");
    const cancelada = {
      ...actual,
      estado: "cancelada",
      motivo,
      uuid_sustitucion: motivo === "01" ? uuid_sustitucion : null,
    };
    archivar(cancelada);
    responder(res, cancelada);
  });
  api.get("/facturacion/facturas", async (req, res) => {
    const { periodo, tipo } = req.query;
    validar(
      typeof periodo === "string" &&
        /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(periodo),
      "periodo",
    );
    validar(["por_venta", "global"].includes(tipo), "tipo");
    const { busqueda = "", estado = "", formato } = req.query;
    validar(typeof busqueda === "string" && busqueda.length <= 150, "busqueda");
    validar(
      ["", "vigente", "cancelada", "cancelacion solicitada"].includes(estado),
      "estado",
    );
    validar(formato === undefined || formato === "xlsx", "formato");
    if (formato && (await autorizar(req, "facturacion.exportar")) !== true)
      return res.status(403).json({ error: { codigo: "SIN_PERMISO" } });
    const normalizar = (v) =>
      String(v ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const texto = normalizar(busqueda.trim());
    const filas = (await repo.facturas(periodo, tipo)).filter(
      (f) =>
        (!estado || f.estado === estado) &&
        [f.cliente, f.folio, f.serie + f.folio, f.uuid, f.folio_venta].some(
          (v) => normalizar(v).includes(texto),
        ),
    );
    res.set("Cache-Control", "no-store");
    responder(res, formato ? await excel(filas, tipo, periodo) : filas);
  });
  app.use((_req, res) => ausente(res));
  // Las respuestas de error nunca exponen SQL, claves o trazas al consumidor.
  app.use((err, _req, res, _next) => {
    if (err.documento || err.code === "ENOENT")
      return res
        .status(503)
        .json({ error: { codigo: "ORIGINAL_NO_DISPONIBLE" } });
    if (err.status === 409 && err.actual)
      return res
        .status(409)
        .json({ error: { codigo: "FICHA_MODIFICADA", actual: err.actual } });
    const status = err.status || 503;
    res.status(status).json({
      error: {
        codigo: status === 503 ? "SERVICIO_NO_DISPONIBLE" : "ENTRADA_INVALIDA",
        campo: err.campo ?? null,
      },
    });
  });
  return app;
}
// Normaliza espacios antes de aplicar los límites del esquema v5.
function lector(body) {
  return (campo, max, requerido = true) => {
    const valor = body?.[campo] ?? "";
    validar(
      typeof valor === "string" &&
        valor.trim().length <= max &&
        (!requerido || valor.trim()),
      campo,
    );
    return valor.trim();
  };
}
function validar(ok, campo) {
  if (!ok)
    throw Object.assign(new Error("Entrada inválida"), { status: 422, campo });
}
function identificador(id) {
  validar(/^[1-9]\d*$/.test(id) && Number(id) <= 2147483647, "id");
  return Number(id);
}
function ausente(res) {
  return res.status(404).json({ error: { codigo: "NO_ENCONTRADO" } });
}
