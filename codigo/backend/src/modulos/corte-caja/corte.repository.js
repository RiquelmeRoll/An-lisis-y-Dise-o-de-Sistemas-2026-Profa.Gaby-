import { pool } from '../../comun/db.js';

// SQL del MCC. Variables con el mismo nombre del documento de requisitos.
const RESUMEN_TURNO = `
SELECT
  t.id AS turno_id, t.caja_id, t.empleado_id, t.fecha_inicio, t.fecha_fin,
  t.fondo_inicial, t.estado,
  (SELECT COUNT(*) FROM recibo_venta r
    WHERE r.turno_id = t.id AND r.estado = 'PENDIENTE_PAGO') AS recibos_pendientes,
  COALESCE((SELECT SUM(r.total) FROM recibo_venta r
    WHERE r.turno_id = t.id AND r.estado = 'PAGO_COMPLETADO'), 0) AS ventas_brutas,
  COALESCE((SELECT SUM(d.monto) FROM devolucion_venta d WHERE d.turno_id = t.id), 0) AS devoluciones_ventas,
  COALESCE((SELECT SUM(p.monto) FROM pago_recibo p
    JOIN recibo_venta r ON r.id = p.recibo_id
    WHERE r.turno_id = t.id AND r.estado = 'PAGO_COMPLETADO' AND p.forma_pago = 'EFECTIVO'), 0) AS ventas_efectivo,
  COALESCE((SELECT SUM(p.monto) FROM pago_recibo p
    JOIN recibo_venta r ON r.id = p.recibo_id
    WHERE r.turno_id = t.id AND r.estado = 'PAGO_COMPLETADO'
      AND p.forma_pago IN ('TARJETA_CREDITO','TARJETA_DEBITO')), 0) AS ventas_tarjeta,
  COALESCE((SELECT SUM(a.monto) FROM abono_credito a
    WHERE a.turno_id = t.id AND a.forma_pago = 'EFECTIVO'), 0) AS abonos_efectivo,
  COALESCE((SELECT SUM(a.monto) FROM abono_credito a WHERE a.turno_id = t.id), 0) AS pagos_creditos,
  COALESCE((SELECT SUM(m.monto) FROM movimiento_efectivo m
    WHERE m.turno_id = t.id AND m.tipo = 'ENTRADA'), 0) AS entradas,
  COALESCE((SELECT SUM(m.monto) FROM movimiento_efectivo m
    WHERE m.turno_id = t.id AND m.tipo = 'SALIDA'), 0) AS salidas,
  COALESCE((SELECT SUM(d.monto) FROM devolucion_venta d
    WHERE d.turno_id = t.id AND d.forma_pago = 'EFECTIVO'), 0) AS devoluciones_efectivo,
  COALESCE((SELECT SUM((dr.precio_publico - dr.precio_costo) / (1 + dr.tasa_iva / 100) * dr.cantidad)
    FROM detalle_recibo dr JOIN recibo_venta r ON r.id = dr.recibo_id
    WHERE r.turno_id = t.id AND r.estado = 'PAGO_COMPLETADO'), 0) AS ganancia,
  COALESCE((SELECT SUM(dr.cantidad * dr.precio_publico
      - dr.cantidad * dr.precio_publico / (1 + dr.tasa_iva / 100))
    FROM detalle_recibo dr JOIN recibo_venta r ON r.id = dr.recibo_id
    WHERE r.turno_id = t.id AND r.estado = 'PAGO_COMPLETADO'), 0) AS impuestos
FROM turno t WHERE t.id = ?`;

export async function obtenerConfiguracion(conexion = pool) {
  const [[fila]] = await conexion.query('SELECT * FROM configuracion_corte WHERE id = 1');
  return fila;
}

export async function guardarConfiguracion(configuracion, usuarioId) {
  await pool.query(
    `INSERT INTO configuracion_corte
       (id, modo_cierre, tolerancia_diferencia, modo_limite_efectivo,
        monto_limite_efectivo, mensaje_limite_efectivo, actualizado_por)
     VALUES (1, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       modo_cierre = VALUES(modo_cierre),
       tolerancia_diferencia = VALUES(tolerancia_diferencia),
       modo_limite_efectivo = VALUES(modo_limite_efectivo),
       monto_limite_efectivo = VALUES(monto_limite_efectivo),
       mensaje_limite_efectivo = VALUES(mensaje_limite_efectivo),
       actualizado_por = VALUES(actualizado_por)`,
    [configuracion.modo_cierre, configuracion.tolerancia_diferencia, configuracion.modo_limite_efectivo,
     configuracion.monto_limite_efectivo, configuracion.mensaje_limite_efectivo, usuarioId],
  );
  return obtenerConfiguracion();
}

export async function abrirTurno({ caja_id, empleado_id, fondo_inicial }) {
  // RN18 se garantiza con columnas generadas únicas en el esquema.
  const [resultado] = await pool.query(
    `INSERT INTO turno (caja_id, empleado_id, fecha_inicio, fondo_inicial, estado)
     VALUES (?, ?, UTC_TIMESTAMP(), ?, 'ABIERTO')`,
    [caja_id, empleado_id, fondo_inicial],
  );
  return obtenerTurno(resultado.insertId);
}

export async function obtenerTurno(turnoId, conexion = pool, bloquear = false) {
  const [[fila]] = await conexion.query(
    `SELECT * FROM turno WHERE id = ?${bloquear ? ' FOR UPDATE' : ''}`, [turnoId]);
  return fila ?? null;
}

export async function turnoActualDeEmpleado(empleadoId) {
  const [[fila]] = await pool.query(
    `SELECT * FROM turno WHERE empleado_id = ? AND estado = 'ABIERTO' ORDER BY id DESC LIMIT 1`,
    [empleadoId]);
  return fila ?? null;
}

export async function resumenTurno(turnoId, conexion = pool) {
  const [[resumen]] = await conexion.query(RESUMEN_TURNO, [turnoId]);
  if (!resumen) return null;
  const [ventas_forma_pago] = await conexion.query(
    `SELECT p.forma_pago, SUM(p.monto) AS importe
       FROM pago_recibo p JOIN recibo_venta r ON r.id = p.recibo_id
      WHERE r.turno_id = ? AND r.estado = 'PAGO_COMPLETADO'
      GROUP BY p.forma_pago ORDER BY p.forma_pago`, [turnoId]);
  const [ventas_departamento] = await conexion.query(
    `SELECT dep.nombre AS departamento, SUM(dr.cantidad * dr.precio_publico) AS importe
       FROM detalle_recibo dr
       JOIN recibo_venta r ON r.id = dr.recibo_id
       JOIN departamento dep ON dep.id = dr.departamento_id
      WHERE r.turno_id = ? AND r.estado = 'PAGO_COMPLETADO'
      GROUP BY dep.id, dep.nombre ORDER BY importe DESC`, [turnoId]);
  return { ...resumen, ventas_forma_pago, ventas_departamento };
}

export async function listarCortes({ fecha_desde, fecha_hasta, filtro_caja, filtro_empleado }) {
  const condiciones = ['c.fecha_creacion >= ?', 'c.fecha_creacion < DATE_ADD(?, INTERVAL 1 DAY)'];
  const parametros = [fecha_desde, fecha_hasta];
  if (filtro_caja) { condiciones.push('c.caja_id = ?'); parametros.push(filtro_caja); }
  if (filtro_empleado) { condiciones.push('c.empleado_id = ?'); parametros.push(filtro_empleado); }
  const [filas] = await pool.query(
    `SELECT c.*, u.nombre AS empleado, ca.nombre AS caja
       FROM corte_caja c
       JOIN usuario u ON u.id = c.empleado_id
       JOIN caja ca ON ca.id = c.caja_id
      WHERE ${condiciones.join(' AND ')}
      ORDER BY c.fecha_creacion DESC LIMIT 500`, parametros);
  return filas;
}

export async function obtenerCorte(corteId) {
  const [[fila]] = await pool.query('SELECT * FROM corte_caja WHERE id = ?', [corteId]);
  return fila ?? null;
}

export async function cortePorIdempotencia(clave) {
  if (!clave) return null;
  const [[fila]] = await pool.query('SELECT * FROM corte_caja WHERE idempotency_key = ?', [clave]);
  return fila ?? null;
}

export async function registrarBitacora(conexion, { usuario_id, evento, detalle, turno_id = null, corte_id = null }) {
  await conexion.query(
    `INSERT INTO bitacora (usuario_id, turno_id, corte_id, evento, detalle, fecha_hora)
     VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [usuario_id, turno_id, corte_id, evento, detalle]);
}

export { pool };
