import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularEfectivoEsperado, evaluarCierre, evaluarLimiteEfectivo, validarFondoInicial,
} from '../src/modulos/corte-caja/reglasCorte.js';
import { reciboPromedio, resolverPeriodo } from '../src/modulos/reportes/reglasReportes.js';
import { aDecimal } from '../src/comun/dinero.js';

test('RN19 fondo inicial no negativo', () => {
  assert.equal(validarFondoInicial('500.00'), 50000);
  assert.throws(() => validarFondoInicial('-1.00'), /negativo/);
});

test('RN21 efectivo esperado', () => {
  const esperado = calcularEfectivoEsperado({
    fondo_inicial: '500.00', ventas_efectivo: '1000.00', abonos_efectivo: '200.00',
    entradas: '100.00', salidas: '300.00', devoluciones_efectivo: '50.00',
  });
  assert.equal(aDecimal(esperado), '1450.00');
});

test('RN23/RN27 sobrante fuera de tolerancia requiere autorización', () => {
  const cierre = evaluarCierre({
    efectivo_contado: '1500.00', efectivo_esperado: '1450.00',
    total_terminal: '800.00', ventas_tarjeta: '800.00',
    tolerancia_diferencia: '10.00', recibos_pendientes: 0,
  });
  assert.equal(cierre.diferencia, '50.00');
  assert.equal(cierre.tipo_ajuste, 'SOBRANTE');
  assert.equal(cierre.requiere_autorizacion, true);
  assert.equal(cierre.saldo_favor_inventario, '50.00');
  assert.equal(cierre.alerta_merma_inventario, true);
});

test('RN30 recibos pendientes bloquean el cierre', () => {
  assert.throws(() => evaluarCierre({
    efectivo_contado: '0.00', efectivo_esperado: '0.00',
    total_terminal: '0.00', ventas_tarjeta: '0.00', recibos_pendientes: 2,
  }), /pendientes de pago en espera: 2/);
});

test('RN28 límite de efectivo en modo bloquear', () => {
  const limite = evaluarLimiteEfectivo({
    efectivo_en_caja: '6000.00', modo_limite_efectivo: 'BLOQUEAR',
    monto_limite_efectivo: '5000.00',
  });
  assert.equal(limite.limite_excedido, true);
  assert.equal(limite.accion, 'BLOQUEAR');
});

test('RN8 periodo semana actual y personalizado inválido', () => {
  assert.deepEqual(
    resolverPeriodo({ periodo: 'SEMANA_ACTUAL', hoy: '2026-12-13' }),
    { periodo: 'SEMANA_ACTUAL', fecha_desde: '2026-12-07', fecha_hasta: '2026-12-13' });
  assert.throws(() => resolverPeriodo({
    periodo: 'PERSONALIZADO', fecha_desde: '2026-12-10', fecha_hasta: '2026-12-09', hoy: '2026-12-13',
  }), /Intervalo de fechas inválido/);
});

test('RN14 recibo promedio sin ventas', () => {
  assert.equal(reciboPromedio({ ventas_totales: '0.00', num_ventas: 0 }), '0.00');
  assert.equal(reciboPromedio({ ventas_totales: '1000.00', num_ventas: 4 }), '250.00');
});
