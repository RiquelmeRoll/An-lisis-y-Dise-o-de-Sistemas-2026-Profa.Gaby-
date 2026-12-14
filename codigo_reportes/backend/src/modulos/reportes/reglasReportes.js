import { aCentavos, aDecimal } from '../../comun/dinero.js';
import { ErrorNegocio } from '../../comun/errores.js';

export const PERIODOS = Object.freeze([
  'DIARIO', 'SEMANA_ACTUAL', 'QUINCENAL', 'MES_ACTUAL', 'MES_ANTERIOR',
  'BIMESTRAL', 'SEMESTRAL', 'ANUAL', 'PERSONALIZADO',
]);

const iso = (fecha) => fecha.toISOString().slice(0, 10);
const sumarDias = (fecha, dias) => new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate() + dias));
const inicioMes = (fecha, meses = 0) => new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + meses, 1));
const finMes = (fecha, meses = 0) => new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + meses + 1, 0));

// MR-CU09 / RF18 / RN8. La zona horaria de negocio se resuelve antes de llamar:
// `hoy` debe ser la fecha local de la tienda en formato AAAA-MM-DD.
export function resolverPeriodo({ periodo = 'SEMANA_ACTUAL', fecha_desde, fecha_hasta, hoy = iso(new Date()) }) {
  if (!PERIODOS.includes(periodo)) throw new ErrorNegocio('periodo inválido', { codigo: 'PERIODO_INVALIDO' });
  const hoyFecha = new Date(`${hoy}T00:00:00Z`);
  let desde;
  let hasta = hoyFecha;

  switch (periodo) {
    case 'DIARIO': desde = hoyFecha; break;
    case 'SEMANA_ACTUAL': {
      const dia = hoyFecha.getUTCDay();
      desde = sumarDias(hoyFecha, dia === 0 ? -6 : 1 - dia); // lunes a hoy
      break;
    }
    case 'QUINCENAL': desde = sumarDias(hoyFecha, -14); break;
    case 'MES_ACTUAL': desde = inicioMes(hoyFecha); break;
    case 'MES_ANTERIOR': desde = inicioMes(hoyFecha, -1); hasta = finMes(hoyFecha, -1); break;
    case 'BIMESTRAL': desde = inicioMes(hoyFecha, -1); break;
    case 'SEMESTRAL': desde = inicioMes(hoyFecha, -5); break;
    case 'ANUAL': desde = new Date(Date.UTC(hoyFecha.getUTCFullYear(), 0, 1)); break;
    case 'PERSONALIZADO': {
      if (!fecha_desde || !fecha_hasta) {
        throw new ErrorNegocio('Intervalo de fechas inválido. Ingrese de nuevo', { codigo: 'INTERVALO_INVALIDO' });
      }
      desde = new Date(`${fecha_desde}T00:00:00Z`);
      hasta = new Date(`${fecha_hasta}T00:00:00Z`);
      break;
    }
    default: desde = hoyFecha;
  }

  if (Number.isNaN(desde.getTime()) || Number.isNaN(hasta.getTime()) || desde > hasta || hasta > hoyFecha) {
    throw new ErrorNegocio('Intervalo de fechas inválido. Ingrese de nuevo', { codigo: 'INTERVALO_INVALIDO' });
  }
  return { periodo, fecha_desde: iso(desde), fecha_hasta: iso(hasta) };
}

export function reciboPromedio({ ventas_totales, num_ventas }) {
  // RN14 / RF16: sin ventas, 0.00 y nunca división entre cero.
  if (!Number.isInteger(num_ventas) || num_ventas < 0) throw new ErrorNegocio('num_ventas inválido');
  if (num_ventas === 0) return '0.00';
  return aDecimal(Math.round(aCentavos(ventas_totales, 'ventas_totales') / num_ventas));
}

export function validarExportacion({ formato_export, hay_clientes }) {
  // MR-CU11 / RF23 / RF24 / RN11 / RN12. El rol se exige en la ruta.
  if (!['XLSX', 'CSV'].includes(formato_export)) throw new ErrorNegocio('formato_export debe ser XLSX o CSV');
  if (!hay_clientes) throw new ErrorNegocio('Aún no hay clientes', { status: 409, codigo: 'SIN_CLIENTES' });
  return formato_export;
}

export function nombreArchivoExportacion(fecha = new Date()) {
  return `abarrotec_ventas_por_cliente_${iso(fecha)}`;
}
