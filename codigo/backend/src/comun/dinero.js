// RN13 / RNF8 / RNF24: el dinero se calcula en centavos enteros.
// DECIMAL(12,2) en MySQL <-> string "123.45" en JSON <-> centavos en dominio.
export function aCentavos(valor, campo = 'monto') {
  if (valor === null || valor === undefined || valor === '') {
    throw Object.assign(new Error(`${campo} es obligatorio`), { status: 400, codigo: 'CAMPO_OBLIGATORIO' });
  }
  const texto = String(valor).trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(texto)) {
    throw Object.assign(new Error(`${campo} debe ser un importe con máximo dos decimales`), { status: 400, codigo: 'IMPORTE_INVALIDO' });
  }
  const negativo = texto.startsWith('-');
  const [enteros, decimales = ''] = texto.replace('-', '').split('.');
  const centavos = Number(enteros) * 100 + Number(decimales.padEnd(2, '0'));
  if (!Number.isSafeInteger(centavos)) throw new Error(`${campo} fuera de rango`);
  return negativo ? -centavos : centavos;
}

export function aDecimal(centavos) {
  const signo = centavos < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(centavos));
  return `${signo}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export const sumar = (...centavos) => centavos.reduce((a, b) => a + b, 0);
