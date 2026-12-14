import { pool } from '../../comun/db.js';

// MR: solo recibos PAGO_COMPLETADO (RN1), por fecha de pago (RN9),
// costo/precio/IVA históricos del renglón (RN2/RN3/RN16).
function filtroCaja(caja_filtro, alias = 'r') {
  return caja_filtro && caja_filtro !== 'TODAS'
    ? { sql: ` AND ${alias}.caja_id = ?`, parametros: [Number(caja_filtro)] }
    : { sql: '', parametros: [] };
}

export async function resumenVentas({ fecha_desde, fecha_hasta, caja_filtro }) {
  const caja = filtroCaja(caja_filtro);
  const [[ventas]] = await pool.query(
    `SELECT COALESCE(SUM(r.total), 0) AS ventas_brutas,
            COUNT(DISTINCT r.id) AS num_ventas,
            COALESCE((SELECT SUM((dr.precio_publico - dr.precio_costo)
                        / (1 + dr.tasa_iva / 100) * dr.cantidad)
                        FROM detalle_recibo dr
                        JOIN recibo_venta r2 ON r2.id = dr.recibo_id
                       WHERE r2.estado = 'PAGO_COMPLETADO'
                         AND DATE(r2.fecha_hora_pago) BETWEEN ? AND ?
                         ${caja.sql.replaceAll('r.', 'r2.')}), 0) AS ganancia
       FROM recibo_venta r
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}`,
    [fecha_desde, fecha_hasta, ...caja.parametros, fecha_desde, fecha_hasta, ...caja.parametros]);
  const [[devoluciones]] = await pool.query(
    `SELECT COALESCE(SUM(d.monto), 0) AS devoluciones_ventas
       FROM devolucion_venta d
       JOIN recibo_venta r ON r.id = d.recibo_id
      WHERE DATE(d.fecha_hora) BETWEEN ? AND ?${caja.sql}`,
    [fecha_desde, fecha_hasta, ...caja.parametros]);
  return { ...ventas, ...devoluciones };
}

export async function serieVentas({ fecha_desde, fecha_hasta, caja_filtro }) {
  const caja = filtroCaja(caja_filtro);
  const [filas] = await pool.query(
    `SELECT DATE(r.fecha_hora_pago) AS etiqueta, SUM(r.total) AS importe
       FROM recibo_venta r
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}
      GROUP BY DATE(r.fecha_hora_pago) ORDER BY etiqueta`,
    [fecha_desde, fecha_hasta, ...caja.parametros]);
  return filas;
}

export async function ventasPorEmpleado({ fecha_desde, fecha_hasta, caja_filtro }) {
  const caja = filtroCaja(caja_filtro);
  const [filas] = await pool.query(
    `SELECT u.id AS empleado_id, u.nombre AS empleado,
            SUM(r.total) AS ventas, COUNT(DISTINCT r.id) AS num_ventas
       FROM recibo_venta r JOIN usuario u ON u.id = r.empleado_id
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}
      GROUP BY u.id, u.nombre ORDER BY ventas DESC`,
    [fecha_desde, fecha_hasta, ...caja.parametros]);
  return filas;
}

export async function ventasPorDepartamento({ fecha_desde, fecha_hasta, caja_filtro }) {
  const caja = filtroCaja(caja_filtro);
  const [filas] = await pool.query(
    `SELECT dep.nombre AS departamento,
            SUM(dr.cantidad * dr.precio_publico) AS ventas,
            SUM((dr.precio_publico - dr.precio_costo) / (1 + dr.tasa_iva / 100) * dr.cantidad) AS ganancia
       FROM detalle_recibo dr
       JOIN recibo_venta r ON r.id = dr.recibo_id
       JOIN departamento dep ON dep.id = dr.departamento_id
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}
      GROUP BY dep.id, dep.nombre ORDER BY ventas DESC`,
    [fecha_desde, fecha_hasta, ...caja.parametros]);
  return filas;
}

export async function ventasPorFormaPago({ fecha_desde, fecha_hasta, caja_filtro }) {
  const caja = filtroCaja(caja_filtro);
  const [filas] = await pool.query(
    `SELECT p.forma_pago, SUM(p.monto) AS importe
       FROM pago_recibo p JOIN recibo_venta r ON r.id = p.recibo_id
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}
      GROUP BY p.forma_pago ORDER BY importe DESC`,
    [fecha_desde, fecha_hasta, ...caja.parametros]);
  return filas;
}

const ORDENES_CLIENTE = {
  folio: 'c.folio ASC',
  nombre: 'c.nombre ASC',
  numero_ventas: 'numero_ventas DESC',
  acumulado_ventas: 'acumulado_ventas DESC',
  acumulado_ganancias: 'acumulado_ganancias DESC',
};

export async function ventasPorCliente({ fecha_desde, fecha_hasta, caja_filtro, orden = 'acumulado_ventas' }) {
  // RN4: público en general (cliente_id NULL) queda fuera del listado individual.
  const caja = filtroCaja(caja_filtro);
  const ordenSql = ORDENES_CLIENTE[orden] ?? ORDENES_CLIENTE.acumulado_ventas;
  const [filas] = await pool.query(
    `SELECT c.folio, c.nombre,
            COUNT(DISTINCT r.id) AS numero_ventas,
            SUM(r.total) AS acumulado_ventas,
            COALESCE((SELECT SUM((dr.precio_publico - dr.precio_costo)
                        / (1 + dr.tasa_iva / 100) * dr.cantidad)
                        FROM detalle_recibo dr
                        JOIN recibo_venta r2 ON r2.id = dr.recibo_id
                       WHERE r2.cliente_id = c.id
                         AND r2.estado = 'PAGO_COMPLETADO'
                         AND DATE(r2.fecha_hora_pago) BETWEEN ? AND ?
                         ${caja.sql.replaceAll('r.', 'r2.')}), 0) AS acumulado_ganancias
       FROM recibo_venta r
       JOIN cliente c ON c.id = r.cliente_id
      WHERE r.estado = 'PAGO_COMPLETADO'
        AND DATE(r.fecha_hora_pago) BETWEEN ? AND ?${caja.sql}
      GROUP BY c.id, c.folio, c.nombre
      ORDER BY ${ordenSql}`,
    [fecha_desde, fecha_hasta, ...caja.parametros, fecha_desde, fecha_hasta, ...caja.parametros]);
  return filas;
}

export async function registrarExportacion({ usuario_id, formato_export, registros_exportados, nombre_archivo }) {
  await pool.query(
    `INSERT INTO bitacora (usuario_id, evento, detalle, fecha_hora)
     VALUES (?, 'EXPORTACION_VENTAS_CLIENTE', ?, UTC_TIMESTAMP())`,
    [usuario_id, JSON.stringify({ formato_export, registros_exportados, nombre_archivo })]);
}

export async function registrarAccesoDenegado(usuario_id, detalle) {
  await pool.query(
    `INSERT INTO bitacora (usuario_id, evento, detalle, fecha_hora)
     VALUES (?, 'ACCESO_DENEGADO', ?, UTC_TIMESTAMP())`, [usuario_id, detalle]);
}
