import { createHmac, randomUUID } from "node:crypto";
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";

// Rol por instalación. Los destinos permitidos los define el operador del POS.
// Solo se consulta el recurso de Abarrotec, sin redirecciones ni destinos libres.
export function equipoLocal({
  directorio,
  principal,
  clave,
  demo = false,
} = {}) {
  const archivo = directorio && join(directorio, "equipo.json");
  let equipo =
    archivo && existsSync(archivo)
      ? JSON.parse(readFileSync(archivo, "utf8"))
      : null;
  const simulado = demo && !principal;
  const destino = simulado ? "demo://principal" : principal;
  if (principal) {
    const url = new URL(principal);
    if (
      url.origin !== principal ||
      !["https:", "http:"].includes(url.protocol) ||
      !clave ||
      clave.length < 32
    )
      throw Error("Revisa CAJA_PRINCIPAL_URL y CAJA_RED_CLAVE");
  }
  return {
    destino,
    simulado,
    actual: () => equipo,
    guardar(datos) {
      if (archivo) {
        mkdirSync(directorio, { recursive: true, mode: 0o700 });
        const tmp = archivo + "." + randomUUID() + ".tmp";
        writeFileSync(tmp, JSON.stringify(datos), { mode: 0o600, flush: true });
        renameSync(tmp, archivo);
      }
      equipo = datos;
    },
    // Verificar tanto el equipo como la base sin revelar identificadores internos.
    firma(reto, id, origen) {
      if (!clave || clave.length < 32) return null;
      return createHmac("sha256", clave)
        .update(JSON.stringify([reto, id, origen]))
        .digest("hex");
    },
  };
}

export function registrarRed(
  api,
  repo,
  autorizar,
  responder,
  identificador,
  ausente,
  red,
) {
  const base = "/configuracion/red";
  const error = (res, codigo, status = 409) =>
    res.status(status).json({ error: { codigo } });
  api.use(base, (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  // Solo la instalación principal responde al reto tras validar su acceso a datos.
  api.get(base + "/principal", async (req, res) => {
    const equipo = red.actual();
    const { reto } = req.query;
    if (
      equipo?.rol !== "principal" ||
      typeof reto !== "string" ||
      !/^[a-f0-9-]{36}$/.test(reto)
    )
      return ausente(res);
    if (!(await repo.cajas()).some((c) => c.id_caja === equipo.id_caja))
      return error(res, "DATOS_NO_DISPONIBLES", 503);
    const firma = red.firma(reto, equipo.id_caja, await repo.identidad());
    if (!firma) return error(res, "RED_NO_CONFIGURADA", 503);
    responder(res, { id_caja: equipo.id_caja, firma });
  });
  async function verificar(equipo) {
    if (!equipo) return "EQUIPO_SIN_CONFIGURAR";
    const cajas = await repo.cajas();
    if (!cajas.some((c) => c.id_caja === equipo.id_caja))
      return "CAJA_INACTIVA";
    const origen = await repo.identidad();
    if (equipo.rol === "principal") return null;
    if (!red.destino || equipo.direccion !== red.destino)
      return "DIRECCION_NO_PERMITIDA";
    if (red.simulado)
      return equipo.id_caja !== 1 && cajas.some((c) => c.id_caja === 1)
        ? null
        : "PRINCIPAL_INVALIDA";
    const reto = randomUUID();
    try {
      const r = await fetch(
        red.destino + "/api/v1" + base + "/principal?reto=" + reto,
        { redirect: "error", signal: AbortSignal.timeout(3000) },
      );
      if (!r.ok) return "DATOS_NO_DISPONIBLES";
      const { data } = await r.json();
      if (
        !data ||
        data.id_caja === equipo.id_caja ||
        !cajas.some((c) => c.id_caja === data.id_caja) ||
        !data.firma ||
        data.firma !== red.firma(reto, data.id_caja, origen)
      )
        return "PRINCIPAL_INVALIDA";
      return null;
    } catch {
      return "PRINCIPAL_INACCESIBLE";
    }
  }
  // Contrato para inicio de sesión y cobros. Revalidar cada vez, sin cachear éxito.
  async function estado(id) {
    const equipo = red.actual();
    if (!equipo && repo.modo === "demo") return null;
    if (equipo && id !== equipo.id_caja) return "EQUIPO_DISTINTO";
    return verificar(equipo);
  }
  api.get(base + "/estado/:id", async (req, res) => {
    const codigo = await estado(identificador(req.params.id));
    responder(res, { operable: !codigo, codigo });
  });
  api.use(base, async (req, res, next) => {
    if ((await autorizar(req, "configuracion.cajas")) !== true)
      return error(res, "SIN_PERMISO", 403);
    next();
  });
  api.get(base, async (_req, res) =>
    responder(res, {
      cajas: await repo.inventarioCajas(),
      equipo: red.actual(),
      destino: red.destino ?? null,
      simulado: red.simulado,
    }),
  );
  api.post(base + "/cajas", async (req, res) => {
    const { nombre_caja: nombre, id_configuracion: id } = req.body ?? {};
    if (
      typeof nombre !== "string" ||
      !nombre.trim() ||
      nombre.trim().length > 50 ||
      !Number.isInteger(id) ||
      id < 1
    )
      return error(res, "CAJA_INVALIDA", 422);
    const nuevo = await repo.registrarCaja(nombre.trim(), id);
    if (nuevo === null) return ausente(res);
    if (!nuevo) return error(res, "CAJA_DUPLICADA");
    responder(res.status(201), { id_caja: nuevo });
  });
  api.put(base + "/cajas/:id", async (req, res) => {
    const id = identificador(req.params.id);
    const { activa, confirmado } = req.body ?? {};
    if (typeof activa !== "boolean" || confirmado !== true)
      return error(res, "CONFIRMACION_REQUERIDA", 422);
    if (!activa && red.actual()?.id_caja === id)
      return error(res, "CAJA_LOCAL");
    if (!(await repo.inventarioCajas()).some((c) => c.id_caja === id))
      return ausente(res);
    if (!(await repo.activarCaja(id, activa)))
      return error(res, "CORTE_ABIERTO");
    responder(res, { id_caja: id, activa });
  });
  async function configurar(req, res) {
    const { rol, id_caja, direccion, confirmado } = req.body ?? {};
    if (
      !["principal", "adicional"].includes(rol) ||
      !Number.isInteger(id_caja) ||
      id_caja <= 0
    )
      return error(res, "CAJA_INVALIDA", 422);
    const datos = {
      rol,
      id_caja,
      direccion: rol === "adicional" ? direccion : null,
    };
    const codigo = await verificar(datos);
    if (codigo) return error(res, codigo);
    if (req.method === "PUT") {
      if (confirmado !== true) return error(res, "CONFIRMACION_REQUERIDA", 422);
      red.guardar(datos);
    }
    responder(res, datos);
  }
  api.post(base + "/probar", configurar);
  api.put(base, configurar);
  return estado;
}
