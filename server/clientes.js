import { centavos, dinero } from "../src/cobros.js";

import { createHash } from "node:crypto";

// CU3. La versión cubre la proyección de contacto, sin depender del orden de
// las columnas ni invalidarse cuando otro módulo registra un pago.
export function versionar(ficha) {
  const version = createHash("sha256")
    .update(JSON.stringify(ficha, Object.keys(ficha).sort()))
    .digest("hex");
  return { ...ficha, version };
}
export function comprobarVersion(ficha, version) {
  const actual = versionar(ficha);
  if (actual.version !== version)
    throw Object.assign(new Error("Ficha modificada"), { status: 409, actual });
}

// CU8. Lista explícita de columnas: el archivo no incluye notas, datos fiscales ni saldos.
const columnas = {
  folio: "Folio",
  nombres: "Nombres",
  apellidos: "Apellidos",
  telefono: "Teléfono",
  correo_electronico: "Correo electrónico",
  domicilio1: "Domicilio",
  domicilio2: "Referencia",
  colonia: "Colonia",
  municipio: "Municipio",
  estado_geografico: "Estado",
  codigo_postal: "Código postal",
};
function celda(valor) {
  const texto = String(valor ?? "");
  // Evitar que la hoja de cálculo interprete el contacto como una fórmula.
  const literal = /^\s*[=+@-]|^[\t\r\n]/.test(texto) ? "'" + texto : texto;
  return '"' + literal.replaceAll('"', '""') + '"';
}
function csv(lista) {
  const lineas = [
    Object.values(columnas),
    ...lista.map((c) => Object.keys(columnas).map((k) => c[k])),
  ];
  return (
    "\uFEFF" + lineas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n"
  );
}

// El proveedor de permisos se inyecta en el servidor. Nunca tomar el rol del cuerpo HTTP.
export function registrarClientes(
  api,
  repo,
  autorizar,
  responder,
  identificador,
  ausente,
) {
  const permisos = ["baja", "exportar", "credito", "historial"];
  const permitido = async (req, p) =>
    (await autorizar(req, "clientes." + p)) === true;
  const exigir = (p) => async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!(await permitido(req, p)))
      return res.status(403).json({ error: { codigo: "SIN_PERMISO" } });
    next();
  };
  api.get("/clientes/permisos", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const opciones = {};
    for (const p of permisos) opciones[p] = await permitido(req, p);
    responder(res, opciones);
  });
  api.get("/clientes/retirados", exigir("historial"), async (_req, res) =>
    responder(res, await repo.retirados()),
  );
  // El folio por sí solo no autoriza consultar el ticket de otro cliente.
  api.get(
    "/clientes/:id/compras/:folio",
    exigir("historial"),
    async (req, res) => {
      const ticket = await repo.detalleCompra(
        identificador(req.params.id),
        identificador(req.params.folio),
      );
      return ticket ? responder(res, ticket) : ausente(res);
    },
  );
  api.get("/clientes/exportar", exigir("exportar"), async (_req, res) => {
    const corte = new Date().toISOString();
    const lista = await repo.clientes();
    responder(res, {
      corte,
      cantidad: lista.length,
      campos: Object.values(columnas),
      nombre: "clientes-" + corte.replaceAll(":", "-") + ".csv",
      csv: csv(lista),
    });
  });
  api.post("/clientes/:id/baja", exigir("baja"), async (req, res) => {
    const id = identificador(req.params.id);
    if (req.body?.confirmado !== true)
      return res
        .status(422)
        .json({ error: { codigo: "CONFIRMACION_REQUERIDA" } });
    const cambio = await repo.baja(id);
    if (!cambio)
      return (await repo.credito(id))
        ? res.status(409).json({ error: { codigo: "SALDO_PENDIENTE" } })
        : ausente(res);
    responder(res, { id_cliente: id, activo: false });
  });
  // Las operaciones de crédito solo modifican autorización y límite. El saldo
  // pertenece a Ventas y Abonos y nunca se toma de la solicitud.
  async function consultar(id, res) {
    const ficha = await repo.credito(id);
    if (!ficha) return ausente(res);
    const autorizado = !!ficha.tiene_credito_autorizado;
    const disponible = autorizado
      ? Math.max(
          0,
          centavos(ficha.limite_credito) - centavos(ficha.saldo_actual),
        )
      : 0;
    responder(res, {
      ...ficha,
      tiene_credito_autorizado: autorizado,
      disponible: dinero(disponible),
    });
  }
  api.get("/clientes/:id/credito", exigir("credito"), (req, res) =>
    consultar(identificador(req.params.id), res),
  );
  api.put("/clientes/:id/credito", exigir("credito"), async (req, res) => {
    const id = identificador(req.params.id);
    const { tiene_credito_autorizado: activo, limite_credito } = req.body ?? {};
    const monto = centavos(limite_credito);
    if (
      typeof activo !== "boolean" ||
      (activo && !(monto > 0 && monto <= 9999999999))
    )
      return res.status(422).json({
        error: { codigo: "LIMITE_INVALIDO", campo: "limite_credito" },
      });
    if (
      !(await repo.cambiarCredito(id, activo, activo ? dinero(monto) : "0.00"))
    ) {
      if (!(await repo.credito(id))) return ausente(res);
      return res
        .status(409)
        .json({ error: { codigo: "LIMITE_INFERIOR_AL_SALDO" } });
    }
    return consultar(id, res);
  });
}
