import {
  calcular,
  centavos,
  dinero,
  unidades,
  direcciones,
} from "../src/cobros.js";

// v5 dispone de 30 caracteres en tipo_redondeo. La codificación queda
// encapsulada aquí. Los consumidores reciben los parámetros como JSON.
const claves = { cliente: "C", negocio: "N", cercano: "M" };
function codificar(r) {
  return r
    ? "R1:" + claves[r.direccion] + ":" + r.unidad + ":" + r.medios.join(",")
    : null;
}
function leer(c) {
  if (!c.redondeo_centavos) return null;
  const [version, clave, u, ids, ...extra] = (c.tipo_redondeo ?? "").split(":");
  const direccion = Object.keys(claves).find((k) => claves[k] === clave);
  const medios = ids?.split(",").map(Number);
  if (
    version !== "R1" ||
    extra.length ||
    !direccion ||
    !unidades.includes(+u) ||
    !medios?.every((id) => Number.isInteger(id) && id > 0)
  )
    throw Error("Regla de redondeo desconocida");
  return { direccion, unidad: +u, medios };
}
function comprobar(ok, campo) {
  if (!ok) throw Object.assign(new Error(campo), { status: 422, campo });
}
// MCon_RN3. No se presume saldo cero si no existe un corte inequívoco.
export function estado(c) {
  const { accion, monto, mensaje, saldo } = c;
  const activo = accion !== "desactivado";
  if (
    !["desactivado", "alertar", "bloquear"].includes(accion) ||
    (activo && !(centavos(monto) > 0))
  )
    throw Error("Política desconocida");
  const efectivo = centavos(saldo);
  const alerta =
    efectivo === null ? null : activo && efectivo >= centavos(monto);
  return {
    accion,
    monto,
    mensaje,
    saldo: efectivo === null ? null : saldo,
    alerta,
    venta_permitida:
      alerta === null ? null : !(alerta && accion === "bloquear"),
    aviso:
      alerta === null
        ? "Saldo no disponible. Verifica el corte abierto."
        : alerta
          ? mensaje || "Se alcanzó el límite de efectivo. Registra un retiro."
          : null,
    redondeo: leer(c),
  };
}

export function registrarCajas(
  api,
  repo,
  responder,
  identificador,
  ausente,
  estadoRed,
) {
  const ruta = "/configuracion/cajas";
  api.get(ruta, async (_req, res) => responder(res, await repo.cajas()));
  // El ID de caja determina el grupo de configuración en el servidor.
  api.use(ruta + "/:id", async (req, res, next) => {
    const id = identificador(req.params.id);
    const caja = await repo.caja(id);
    if (!caja) return ausente(res);
    const config = await repo.config(caja.id_configuracion);
    res.set("Cache-Control", "no-store");
    res.locals.caja = caja;
    res.locals.pagos = config.pagos;
    next();
  });
  api.get(ruta + "/:id", (_req, res) =>
    responder(res, { ...estado(res.locals.caja), pagos: res.locals.pagos }),
  );
  api.put(ruta + "/:id", async (req, res) => {
    const {
      accion,
      monto,
      mensaje = "",
      redondeo: r,
      confirmado,
    } = req.body ?? {};
    comprobar(
      ["desactivado", "alertar", "bloquear"].includes(accion),
      "accion",
    );
    const limite = centavos(monto);
    comprobar(
      accion === "desactivado" || (limite > 0 && limite <= 9999999999),
      "limite_efectivo",
    );
    comprobar(
      typeof mensaje === "string" && mensaje.trim().length <= 255,
      "mensaje",
    );
    if (r !== null) {
      comprobar(
        r &&
          Object.hasOwn(direcciones, r.direccion) &&
          typeof r.direccion === "string" &&
          unidades.includes(r.unidad),
        "redondeo",
      );
      comprobar(
        Array.isArray(r.medios) &&
          r.medios.length > 0 &&
          new Set(r.medios).size === r.medios.length &&
          r.medios.every((id) =>
            res.locals.pagos.some((p) => p.id_forma_pago === id),
          ),
        "medios",
      );
      comprobar(codificar(r).length <= 30, "medios");
    }
    comprobar(
      (accion !== "bloquear" && !r) || confirmado === true,
      "confirmacion",
    );
    const c = res.locals.caja;
    await repo.guardarCaja(c.id_configuracion, {
      accion,
      monto: accion === "desactivado" ? null : dinero(limite),
      mensaje: mensaje.trim(),
      tipo_redondeo: codificar(r),
      redondeo_centavos: !!r,
    });
    responder(res, estado(await repo.caja(c.id_caja)));
  });
  // Ventas consulta antes de cobrar. El saldo nunca proviene del navegador.
  api.post(ruta + "/:id/evaluar", async (req, res) => {
    const codigo = await estadoRed(res.locals.caja.id_caja);
    if (codigo)
      return res
        .status(409)
        .json({ error: { codigo }, data: { venta_permitida: false } });
    const { importe, id_forma_pago } = req.body ?? {};
    const original = centavos(importe);
    comprobar(original !== null, "importe");
    comprobar(
      res.locals.pagos.some(
        (p) => p.id_forma_pago === id_forma_pago && p.habilitada,
      ),
      "id_forma_pago",
    );
    const actual = estado(res.locals.caja);
    responder(res, {
      ...actual,
      cobro: calcular(original, actual.redondeo, id_forma_pago),
    });
  });
}
