import { aCentavos, aDecimal } from '../../comun/dinero.js';
import { ErrorNegocio } from '../../comun/errores.js';

// Variables exactas del documento de requisitos, módulo de corte de caja.
// Todos los importes entran como DECIMAL(12,2) y se calculan en centavos.

export function validarFondoInicial(fondo_inicial) {
  // MCC-CU01 / RF5 / RN19
  const centavos = aCentavos(fondo_inicial, 'fondo_inicial');
  if (centavos < 0) {
    throw new ErrorNegocio('El fondo inicial no puede ser un importe negativo', { codigo: 'FONDO_NEGATIVO' });
  }
  return centavos;
}

export function validarMovimientoEfectivo({ monto, motivo, efectivo_esperado }) {
  // RN20: monto > 0, motivo obligatorio; la salida no supera lo disponible.
  const montoCentavos = aCentavos(monto, 'monto');
  if (montoCentavos <= 0) throw new ErrorNegocio('El monto debe ser mayor a $0.00', { codigo: 'MONTO_INVALIDO' });
  if (!String(motivo ?? '').trim()) throw new ErrorNegocio('El motivo es obligatorio', { codigo: 'MOTIVO_OBLIGATORIO' });
  return montoCentavos;
}

export function calcularEfectivoEsperado({
  fondo_inicial,
  ventas_efectivo,
  abonos_efectivo,
  entradas,
  salidas,
  devoluciones_efectivo,
}) {
  // RN21 / RF6. Tarjeta, transferencia y cheque no son dinero en caja.
  return (
    aCentavos(fondo_inicial, 'fondo_inicial') +
    aCentavos(ventas_efectivo, 'ventas_efectivo') +
    aCentavos(abonos_efectivo, 'abonos_efectivo') +
    aCentavos(entradas, 'entradas') -
    aCentavos(salidas, 'salidas') -
    aCentavos(devoluciones_efectivo, 'devoluciones_efectivo')
  );
}

export function evaluarCierre({
  efectivo_contado,
  efectivo_esperado,
  total_terminal,
  ventas_tarjeta,
  tolerancia_diferencia = '0.00',
  modo_cierre = 'CON_AJUSTE',
  recibos_pendientes = 0,
}) {
  // MCC-CU05 / RF9 / RF10 / RN22-RN25, RN27, RN29, RN30.
  if (!Number.isInteger(recibos_pendientes) || recibos_pendientes < 0) {
    throw new ErrorNegocio('recibos_pendientes debe ser un entero mayor o igual a cero');
  }
  if (recibos_pendientes > 0) {
    throw new ErrorNegocio(
      `No se puede cerrar el turno mientras existan recibos pendientes de pago en espera: ${recibos_pendientes}.`,
      { status: 409, codigo: 'RECIBOS_PENDIENTES', detalle: { recibos_pendientes } },
    );
  }

  const esperado = aCentavos(efectivo_esperado, 'efectivo_esperado');
  const tolerancia = aCentavos(tolerancia_diferencia, 'tolerancia_diferencia');
  const tarjetaEsperada = aCentavos(ventas_tarjeta, 'ventas_tarjeta');
  const tarjetaTerminal = aCentavos(total_terminal, 'total_terminal');
  const diferencia_tarjeta = tarjetaTerminal - tarjetaEsperada;

  if (modo_cierre === 'SIN_AJUSTE') {
    return {
      modo_cierre,
      efectivo_esperado: aDecimal(esperado),
      efectivo_contado: null,
      diferencia: null,
      diferencia_tarjeta: aDecimal(diferencia_tarjeta),
      tipo_ajuste: 'NINGUNO',
      requiere_autorizacion: Math.abs(diferencia_tarjeta) > tolerancia,
      saldo_favor_inventario: '0.00',
      alerta_merma_inventario: false,
    };
  }
  if (modo_cierre !== 'CON_AJUSTE') throw new ErrorNegocio('modo_cierre debe ser CON_AJUSTE o SIN_AJUSTE');

  const contado = aCentavos(efectivo_contado, 'efectivo_contado');
  if (contado < 0) throw new ErrorNegocio('El efectivo contado no puede ser negativo');
  const diferencia = contado - esperado;
  const tipo_ajuste = diferencia > 0 ? 'SOBRANTE' : diferencia < 0 ? 'FALTANTE' : 'NINGUNO';

  return {
    modo_cierre,
    efectivo_esperado: aDecimal(esperado),
    efectivo_contado: aDecimal(contado),
    diferencia: aDecimal(diferencia),
    diferencia_tarjeta: aDecimal(diferencia_tarjeta),
    tipo_ajuste,
    // RN27: basta que efectivo o tarjeta supere la tolerancia.
    requiere_autorizacion: Math.abs(diferencia) > tolerancia || Math.abs(diferencia_tarjeta) > tolerancia,
    // RN10: el sobrante queda a favor para revisión; no es ingreso libre.
    saldo_favor_inventario: diferencia > 0 ? aDecimal(diferencia) : '0.00',
    alerta_merma_inventario: diferencia > 0,
  };
}

export function evaluarLimiteEfectivo({
  efectivo_en_caja,
  modo_limite_efectivo = 'DESACTIVADO',
  monto_limite_efectivo = '0.00',
  mensaje_limite_efectivo = 'Monto de efectivo en caja excedido. Retiro necesario',
}) {
  // RN28 / RF12 / RF13. No es caso de uso: se evalúa al cobrar o registrar efectivo.
  const efectivo = aCentavos(efectivo_en_caja, 'efectivo_en_caja');
  const limite = aCentavos(monto_limite_efectivo, 'monto_limite_efectivo');
  if (limite < 0) throw new ErrorNegocio('El monto del límite de efectivo no puede ser negativo');
  const limite_excedido = modo_limite_efectivo !== 'DESACTIVADO' && limite > 0 && efectivo > limite;
  return {
    efectivo_en_caja: aDecimal(efectivo),
    limite_excedido,
    accion: !limite_excedido ? 'PERMITIR' : modo_limite_efectivo === 'BLOQUEAR' ? 'BLOQUEAR' : 'AVISAR',
    mensaje: limite_excedido ? mensaje_limite_efectivo : null,
  };
}

export function validarConfiguracionCorte(configuracion) {
  // MCC-CU06 / RF11 / RF12 / RN23 / RN28. Solo el administrador guarda (ruta).
  const {
    modo_cierre,
    tolerancia_diferencia = '0.00',
    modo_limite_efectivo,
    monto_limite_efectivo = '0.00',
    mensaje_limite_efectivo = 'Monto de efectivo en caja excedido. Retiro necesario',
  } = configuracion ?? {};
  if (!['CON_AJUSTE', 'SIN_AJUSTE'].includes(modo_cierre)) throw new ErrorNegocio('modo_cierre inválido');
  if (!['DESACTIVADO', 'SOLO_AVISAR', 'BLOQUEAR'].includes(modo_limite_efectivo)) {
    throw new ErrorNegocio('modo_limite_efectivo inválido');
  }
  const tolerancia = aCentavos(tolerancia_diferencia, 'tolerancia_diferencia');
  const limite = aCentavos(monto_limite_efectivo, 'monto_limite_efectivo');
  if (tolerancia < 0 || limite < 0) throw new ErrorNegocio('Tolerancia y límite no pueden ser negativos');
  return {
    modo_cierre,
    tolerancia_diferencia: aDecimal(tolerancia),
    modo_limite_efectivo,
    monto_limite_efectivo: aDecimal(limite),
    mensaje_limite_efectivo: String(mensaje_limite_efectivo).slice(0, 255),
  };
}
