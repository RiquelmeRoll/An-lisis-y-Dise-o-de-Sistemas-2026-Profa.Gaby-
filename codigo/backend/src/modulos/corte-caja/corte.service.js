import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';
import { aCentavos, aDecimal } from '../../comun/dinero.js';
import { ErrorNegocio } from '../../comun/errores.js';
import { esAdministrador, ROLES } from '../../comun/autorizacion.js';
import {
  calcularEfectivoEsperado, evaluarCierre, validarConfiguracionCorte, validarFondoInicial,
} from './reglasCorte.js';
import * as repo from './corte.repository.js';

const dec = (valor) => aDecimal(aCentavos(String(valor ?? '0'), 'importe'));

export function presentarResumen(resumen, usuario) {
  // RF1/RF6/RF7/RF8: la ganancia solo la ve el administrador.
  const ventas_totales = dec(Number(resumen.ventas_brutas) - Number(resumen.devoluciones_ventas));
  const efectivo_esperado = aDecimal(calcularEfectivoEsperado(resumen));
  const salida = {
    tipo_corte: 'CAJA',
    turno_id: resumen.turno_id,
    caja_id: resumen.caja_id,
    empleado_id: resumen.empleado_id,
    fecha_inicio: resumen.fecha_inicio,
    fecha_fin: resumen.fecha_fin,
    fondo_inicial: dec(resumen.fondo_inicial),
    ventas_totales,
    ventas_efectivo: dec(resumen.ventas_efectivo),
    abonos_efectivo: dec(resumen.abonos_efectivo),
    entradas: dec(resumen.entradas),
    salidas: dec(resumen.salidas),
    devoluciones_efectivo: dec(resumen.devoluciones_efectivo),
    devoluciones_ventas: dec(resumen.devoluciones_ventas),
    efectivo_esperado,
    ingresos_contado: dec(Number(resumen.ventas_efectivo) - Number(resumen.devoluciones_efectivo)),
    ventas_forma_pago: resumen.ventas_forma_pago,
    ventas_departamento: resumen.ventas_departamento,
    impuestos: dec(resumen.impuestos),
    pagos_creditos: dec(resumen.pagos_creditos),
    recibos_pendientes: resumen.recibos_pendientes,
  };
  if (esAdministrador(usuario)) salida.ganancia = dec(resumen.ganancia);
  return salida;
}

function verificarContrasenaAdmin(hashGuardado, contrasena) {
  // Formato esperado del módulo de acceso: scrypt:salHex:hashHex.
  // Si el equipo usa otro algoritmo, se cambia solo esta función.
  if (!hashGuardado || !contrasena) return false;
  const [algoritmo, sal, hash] = String(hashGuardado).split(':');
  if (algoritmo !== 'scrypt' || !sal || !hash) return false;
  const calculado = scryptSync(contrasena, Buffer.from(sal, 'hex'), 64);
  const esperado = Buffer.from(hash, 'hex');
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

export async function abrirTurno(usuario, { caja_id, fondo_inicial }) {
  const fondo = validarFondoInicial(fondo_inicial);
  try {
    return await repo.abrirTurno({ caja_id, empleado_id: usuario.id, fondo_inicial: aDecimal(fondo) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new ErrorNegocio('Ya existe un turno de trabajo abierto en esta caja o para este empleado',
        { status: 409, codigo: 'TURNO_YA_ABIERTO' });
    }
    throw err;
  }
}

export async function consultarCorteActual(usuario) {
  const turno = await repo.turnoActualDeEmpleado(usuario.id);
  if (!turno) throw new ErrorNegocio('No hay turno abierto', { status: 404, codigo: 'SIN_TURNO' });
  return presentarResumen(await repo.resumenTurno(turno.id), usuario);
}

export async function validacionCierre(usuario, turnoId) {
  // MCC-CU05 paso 2-3. En modo con ajuste NO se envía efectivo_esperado (RN22).
  const turno = await repo.obtenerTurno(turnoId);
  if (!turno || turno.estado !== 'ABIERTO') throw new ErrorNegocio('El turno no está abierto', { status: 409 });
  if (turno.empleado_id !== usuario.id && !esAdministrador(usuario)) {
    throw new ErrorNegocio('Acceso denegado', { status: 403, codigo: 'ACCESO_DENEGADO' });
  }
  const [resumen, configuracion] = await Promise.all([
    repo.resumenTurno(turnoId), repo.obtenerConfiguracion()]);
  return {
    turno_id: turno.id,
    modo_cierre: configuracion.modo_cierre,
    recibos_pendientes: resumen.recibos_pendientes,
    mensaje: resumen.recibos_pendientes > 0
      ? `No se puede cerrar el turno mientras existan recibos pendientes de pago en espera: ${resumen.recibos_pendientes}.`
      : configuracion.modo_cierre === 'CON_AJUSTE'
        ? '¿Cuánto efectivo hay en caja?'
        : '¿Está usted seguro que desea cerrar su turno?',
  };
}

export async function cerrarTurno(usuario, turnoId, datos, idempotencyKey) {
  // RNF7/RNF15: atómico e idempotente. Repetir con la misma clave devuelve el mismo corte.
  const existente = await repo.cortePorIdempotencia(idempotencyKey);
  if (existente) return existente;

  const conexion = await repo.pool.getConnection();
  try {
    await conexion.beginTransaction();
    const turno = await repo.obtenerTurno(turnoId, conexion, true);
    if (!turno || turno.estado !== 'ABIERTO') {
      throw new ErrorNegocio('El turno no está abierto', { status: 409, codigo: 'TURNO_NO_ABIERTO' });
    }
    if (turno.empleado_id !== usuario.id && !esAdministrador(usuario)) {
      throw new ErrorNegocio('Acceso denegado', { status: 403, codigo: 'ACCESO_DENEGADO' });
    }
    const resumen = await repo.resumenTurno(turnoId, conexion);
    const configuracion = await repo.obtenerConfiguracion(conexion);
    const efectivo_esperado = aDecimal(calcularEfectivoEsperado(resumen));
    const evaluacion = evaluarCierre({
      efectivo_contado: datos.efectivo_contado,
      efectivo_esperado,
      total_terminal: datos.total_terminal ?? '0.00',
      ventas_tarjeta: resumen.ventas_tarjeta,
      tolerancia_diferencia: configuracion.tolerancia_diferencia,
      modo_cierre: configuracion.modo_cierre,
      recibos_pendientes: resumen.recibos_pendientes,
    });

    let autorizado_por = null;
    if (evaluacion.requiere_autorizacion) {
      // RN27: contraseña y motivo del administrador, verificados en servidor.
      const [[admin]] = await conexion.query(
        `SELECT id, contrasena_hash FROM usuario
          WHERE id = ? AND rol = 'ADMINISTRADOR' AND activo = 1`, [datos.autorizado_por ?? 0]);
      if (!admin || !String(datos.motivo_autorizacion ?? '').trim()
          || !verificarContrasenaAdmin(admin.contrasena_hash, datos.contrasena_administrador)) {
        throw new ErrorNegocio(
          'La diferencia supera la tolerancia configurada. Ingrese contraseña y motivo del administrador.',
          { status: 403, codigo: 'AUTORIZACION_REQUERIDA', detalle: evaluacion });
      }
      autorizado_por = admin.id;
    }

    const presentado = presentarResumen(resumen, { rol: ROLES.ADMINISTRADOR });
    const [resultado] = await conexion.query(
      `INSERT INTO corte_caja
        (tipo_corte, turno_id, caja_id, empleado_id, fecha_inicio, fecha_fin,
         fondo_inicial, ventas_totales, ganancia, ventas_efectivo, abonos_efectivo,
         entradas, salidas, devoluciones_efectivo, devoluciones_ventas,
         efectivo_esperado, efectivo_contado, diferencia, diferencia_tarjeta,
         tipo_ajuste, saldo_favor_inventario, alerta_merma_inventario,
         ingresos_contado, impuestos, pagos_creditos,
         autorizado_por, motivo_autorizacion, idempotency_key, fecha_creacion)
       VALUES ('CAJA', ?, ?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [turno.id, turno.caja_id, turno.empleado_id, turno.fecha_inicio,
       presentado.fondo_inicial, presentado.ventas_totales, presentado.ganancia,
       presentado.ventas_efectivo, presentado.abonos_efectivo, presentado.entradas,
       presentado.salidas, presentado.devoluciones_efectivo, presentado.devoluciones_ventas,
       evaluacion.efectivo_esperado, evaluacion.efectivo_contado, evaluacion.diferencia,
       evaluacion.diferencia_tarjeta, evaluacion.tipo_ajuste,
       evaluacion.saldo_favor_inventario, evaluacion.alerta_merma_inventario ? 1 : 0,
       presentado.ingresos_contado, presentado.impuestos, presentado.pagos_creditos,
       autorizado_por, datos.motivo_autorizacion ?? null, idempotencyKey ?? null]);

    if (evaluacion.tipo_ajuste !== 'NINGUNO') {
      // RN23: ajuste sin alterar ventas.
      await conexion.query(
        `INSERT INTO movimiento_efectivo
           (turno_id, usuario_id, tipo, origen, monto, motivo, fecha_hora)
         VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [turno.id, usuario.id,
         evaluacion.tipo_ajuste === 'SOBRANTE' ? 'ENTRADA' : 'SALIDA',
         evaluacion.tipo_ajuste === 'SOBRANTE' ? 'AJUSTE_SOBRANTE' : 'AJUSTE_FALTANTE',
         aDecimal(Math.abs(aCentavos(evaluacion.diferencia))),
         `Ajuste automático por ${evaluacion.tipo_ajuste.toLowerCase()} al cerrar turno`]);
    }

    await conexion.query(
      `UPDATE turno SET estado = 'CERRADO', fecha_fin = UTC_TIMESTAMP() WHERE id = ?`, [turno.id]);
    await repo.registrarBitacora(conexion, {
      usuario_id: usuario.id, turno_id: turno.id, corte_id: resultado.insertId,
      evento: 'CIERRE_TURNO',
      detalle: `diferencia=${evaluacion.diferencia ?? 'sin ajuste'} tarjeta=${evaluacion.diferencia_tarjeta}`,
    });
    await conexion.commit();
    return repo.obtenerCorte(resultado.insertId);
  } catch (err) {
    await conexion.rollback();
    if (err.code === 'ER_DUP_ENTRY' && idempotencyKey) return repo.cortePorIdempotencia(idempotencyKey);
    throw err;
  } finally {
    conexion.release();
  }
}

export async function consultarCorteDia(usuario, fecha) {
  // MCC-CU03 / RF3 / RN10 / RN26.
  const [abiertos] = await repo.pool.query(
    `SELECT t.caja_id, c.nombre AS caja, t.empleado_id
       FROM turno t JOIN caja c ON c.id = t.caja_id
      WHERE t.estado = 'ABIERTO' AND DATE(t.fecha_inicio) <= ?`, [fecha]);
  if (abiertos.length > 0) {
    throw new ErrorNegocio('Existen turnos de trabajo abiertos en las cajas pendientes de cerrar',
      { status: 409, codigo: 'TURNOS_ABIERTOS', detalle: { cajas_pendientes: abiertos } });
  }
  const [[totales]] = await repo.pool.query(
    `SELECT COUNT(*) AS cortes,
            COALESCE(SUM(ventas_totales), 0) AS ventas_totales,
            COALESCE(SUM(ganancia), 0) AS ganancia,
            COALESCE(SUM(efectivo_esperado), 0) AS efectivo_esperado,
            COALESCE(SUM(efectivo_contado), 0) AS efectivo_contado,
            COALESCE(SUM(diferencia), 0) AS diferencia,
            COALESCE(SUM(saldo_favor_inventario), 0) AS saldo_favor_inventario
       FROM corte_caja
      WHERE tipo_corte = 'CAJA' AND DATE(fecha_creacion) = ?`, [fecha]);
  const salida = { tipo_corte: 'DIA', fecha, ...totales };
  if (!esAdministrador(usuario)) delete salida.ganancia;
  return salida;
}

export async function guardarConfiguracion(usuario, datos) {
  return repo.guardarConfiguracion(validarConfiguracionCorte(datos), usuario.id);
}

export const huellaIdempotencia = (clave) =>
  clave ? createHash('sha256').update(String(clave)).digest('hex') : null;
