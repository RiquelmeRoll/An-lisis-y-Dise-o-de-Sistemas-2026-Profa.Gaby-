import { comprobarVersion } from "./clientes.js";
// Cada instancia comienza con datos ficticios. Nunca se conecta a MySQL.
export function demo() {
  const clientes = ["Lucía Vega", "Mateo Luna", "Ana Ríos", "Diego Soto"].map(
    (nombre, i) => {
      const [nombres, apellidos] = nombre.split(" ");
      return {
        id_cliente: i + 1,
        folio: 101 + i,
        nombres,
        apellidos,
        telefono: "550000000" + i,
        correo_electronico: "demo" + i + "@example.org",
        domicilio1: "Calle Central " + (i + 1),
      };
    },
  );
  const config = {
    nombre_negocio: "Tienda de ejemplo",
    iva_tasa_default: "16.00",
    precios_incluyen_iva: true,
    pagos: ["EFECTIVO", "TARJETA", "TRANSFERENCIA", "CHEQUE", "VALES"].map(
      (nombre, i) => ({ nombre, id_forma_pago: i + 1, habilitada: i < 3 }),
    ),
  };
  const hoy = new Date();
  const mes =
    hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0");
  const filas = clientes.map((c, i) => ({
    id_factura: i + 1,
    fecha_emision: mes + "-01 08:00:00",
    serie: "A",
    folio: 210 + i,
    cliente: c.nombres + " " + c.apellidos,
    subtotal: "100.00",
    impuestos: "16.00",
    total: "116.00",
    estado: i === 1 ? "cancelada" : "vigente",
    folio_venta: i === 3 ? null : 410 + i,
  }));
  // Mantener el mismo contrato que MySQL para clientes sin datos fiscales.
  const fiscales = new Map();
  fiscales.set(2, {
    rfc: "XAXX010101000",
    razon_social: "Ejemplo de prácticas",
    regimen_fiscal: "616",
    uso_cfdi: "S01",
    codigo_postal_fiscal: "01000",
  });
  // La factura del ticket 411 se canceló. Los otros dos tickets son anónimos.
  const elegibles = [
    { folio: 411, id_cliente: 2, total: "116.00" },
    { folio: 501, id_cliente: null, total: "40.05" },
    { folio: 502, id_cliente: null, total: "20.10" },
  ].map((v, i) => ({
    ...v,
    fecha_hora_pago:
      mes + "-" + String(hoy.getDate()).padStart(2, "0") + " 08:00:00",
    conceptos: [
      {
        folio: v.folio,
        id_producto: i + 1,
        descripcion: ["Café molido", "Arroz", "Jabón & limón"][i],
        cantidad: "1.000",
        precio_unitario: v.total,
        tasa_iva: i === 1 ? "0.00" : "16.00",
        importe: v.total,
      },
    ],
  }));
  const ticket = {
    rfc_ticket: "",
    lineas_arriba: 0,
    lineas_abajo: 0,
    incluir_precio_unitario: true,
    descripcion_completa: false,
    imprimir_datos_cliente: false,
    nombre_negocio_ticket: config.nombre_negocio,
    direccion_ticket: "",
    telefono_ticket: "",
    mensaje_final: "Gracias por tu compra",
  };
  const retirados = new Set();
  const creditos = new Map([
    [
      2,
      {
        tiene_credito_autorizado: true,
        limite_credito: "500.00",
        saldo_actual: "125.00",
        fecha_ultimo_pago: null,
      },
    ],
  ]);
  const existe = (id) =>
    !retirados.has(id) && clientes.some((c) => c.id_cliente === id);
  const credito = (id) =>
    existe(id)
      ? (creditos.get(id) ?? {
          tiene_credito_autorizado: false,
          limite_credito: "0.00",
          saldo_actual: "0.00",
          fecha_ultimo_pago: null,
        })
      : null;
  const politica = {
    accion: "desactivado",
    monto: null,
    mensaje: "",
    tipo_redondeo: null,
    redondeo_centavos: false,
  };
  const cajas = [
    { id_caja: 1, nombre_caja: "Caja principal", id_configuracion: 1 },
    { id_caja: 2, nombre_caja: "Caja adicional", id_configuracion: 1 },
  ];
  const inactivas = new Set();
  return {
    modo: "demo",
    identidad: async () => "abarrotec-demo",
    inventarioCajas: () =>
      cajas.map((c) => ({ ...c, activa: !inactivas.has(c.id_caja) })),
    registrarCaja(nombre, id) {
      if (id !== 1) return null;
      if (
        cajas.some((c) => c.nombre_caja.toLowerCase() === nombre.toLowerCase())
      )
        return false;
      cajas.push({
        id_caja: cajas.length + 1,
        nombre_caja: nombre,
        id_configuracion: id,
      });
      return cajas.length;
    },
    activarCaja(id, activa) {
      if (!activa && id <= 2) return false;
      if (activa) inactivas.delete(id);
      else inactivas.add(id);
      return true;
    },
    cajas: () => cajas.filter((c) => !inactivas.has(c.id_caja)),
    caja: (id) =>
      !inactivas.has(id) && cajas.some((c) => c.id_caja === id)
        ? {
            ...politica,
            id_caja: id,
            id_configuracion: 1,
            saldo: id === 1 ? "1500.00" : id === 2 ? "350.00" : null,
          }
        : null,
    guardarCaja: (_id, datos) => Object.assign(politica, datos),
    elegibles: (folios, periodo) =>
      elegibles.filter(
        (v) =>
          (!folios || folios.includes(v.folio)) &&
          (!periodo ||
            (v.fecha_hora_pago >= periodo.desde &&
              v.fecha_hora_pago < periodo.hasta)),
      ),
    fiscal: (id) => (existe(id) ? (fiscales.get(id) ?? {}) : null),
    guardarFiscal: (id, datos) => existe(id) && fiscales.set(id, datos),
    ticket: (id) => (id === 1 ? ticket : null),
    guardarTicket: (id, datos) => id === 1 && Object.assign(ticket, datos),
    compras: (id, incluirRetirados = false) =>
      existe(id) || (incluirRetirados && retirados.has(id))
        ? filas
            .filter((f) => f.id_factura === id && f.folio_venta)
            .map((f) => ({
              folio: f.folio_venta,
              fecha_hora_pago: f.fecha_emision,
              total: f.total,
            }))
        : null,
    clientes: () => clientes.filter((c) => existe(c.id_cliente)),
    retirados: () =>
      clientes
        .filter((c) => retirados.has(c.id_cliente))
        .map(({ id_cliente, folio, nombres, apellidos }) => ({
          id_cliente,
          folio,
          nombres,
          apellidos,
        })),
    baja: (id) => credito(id)?.saldo_actual === "0.00" && retirados.add(id),
    credito,
    cambiarCredito(id, activo, limite) {
      const ficha = credito(id);
      if (!ficha || (activo && Number(limite) < Number(ficha.saldo_actual)))
        return false;
      creditos.set(id, {
        ...ficha,
        tiene_credito_autorizado: activo,
        limite_credito: limite,
      });
      return true;
    },
    detalleCompra(id, folio) {
      const v = filas.find(
        (f) => f.id_factura === id && f.folio_venta === folio,
      );
      if (!v) return null;
      const disponible = elegibles.find((t) => t.folio === folio);
      if (disponible)
        return {
          folio,
          fecha_hora_pago: v.fecha_emision,
          total: v.total,
          conceptos: disponible.conceptos,
        };
      return {
        folio,
        fecha_hora_pago: v.fecha_emision,
        total: v.total,
        conceptos: [
          {
            descripcion: "Café molido",
            cantidad: "2.000",
            precio_unitario: "45.00",
            tasa_iva: "16.00",
            importe: "90.00",
          },
          {
            descripcion: "Filtros de papel",
            cantidad: "1.000",
            precio_unitario: "26.00",
            tasa_iva: "16.00",
            importe: "26.00",
          },
        ],
      };
    },
    guardar(id, datos, version) {
      if (id) {
        if (!existe(id)) return null;
        const c = clientes.find((x) => x.id_cliente === id);
        comprobarVersion(c, version);
        return c && Object.assign(c, datos);
      }
      const c = { ...datos, id_cliente: clientes.length + 1, folio: null };
      clientes.push(c);
      return c;
    },
    config: (id) => (id === 1 ? config : null),
    actualizar(id, iva, incluye, pagos) {
      config.iva_tasa_default = iva;
      config.precios_incluyen_iva = incluye;
      for (const p of config.pagos)
        p.habilitada = pagos.find(
          (x) => x.id_forma_pago === p.id_forma_pago,
        ).habilitada;
    },
    facturas: (periodo, tipo) =>
      filas.filter(
        (f) =>
          periodo === mes && (tipo === "global") === (f.folio_venta === null),
      ),
  };
}
