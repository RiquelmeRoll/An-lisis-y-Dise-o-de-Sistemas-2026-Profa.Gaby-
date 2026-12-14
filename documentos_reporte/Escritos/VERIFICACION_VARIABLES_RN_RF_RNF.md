# Verificación de variables, RN, RF y RNF — MCC/MR

Indicación de Ángel aplicada: se usan las variables del documento de requisitos y cada una se rastrea a su regla, requerimiento y archivo de código.

## Variables MCC, módulo de corte de caja

| Variable | Tipo | CU | RN/RF | Dónde se usa |
|---|---|---|---|---|
| `fondo_inicial` | DECIMAL(12,2) | MCC-CU01 | RN19, RF5 | `reglasCorte.validarFondoInicial`, tabla `turno` |
| `tipo_corte` | ENUM CAJA/DIA | MCC-CU02/CU03 | RF2, RF3 | `corte.service`, tabla `corte_caja` |
| `empleado_id` | INT | MCC-CU02/CU08 | RN11, RF4, RF14 | rutas y repositorio de corte |
| `fecha_inicio`, `fecha_fin` | DATETIME UTC | MCC-CU02/CU03 | RN9, RF2 | `turno`, `corte_caja` |
| `ventas_totales` | DECIMAL(12,2) | MCC-CU02/CU03 | RN1, RN17, RF1 | `presentarResumen` |
| `ganancia` | DECIMAL(12,2) | MCC-CU02/CU03 | RN2, RF1 | solo administrador en la respuesta |
| `ventas_efectivo` | DECIMAL(12,2) | MCC-CU02/CU03 | RN21, RF6 | resumen SQL del turno |
| `abonos_efectivo` | DECIMAL(12,2) | MCC-CU02/CU03 | RN6, RN21, RF6 | tabla `abono_credito` por turno |
| `entradas`, `salidas` | DECIMAL(12,2) | MCC-CU02/CU03 | RN20, RF6/RF7 | tabla `movimiento_efectivo` |
| `devoluciones_efectivo` | DECIMAL(12,2) | MCC-CU02/CU03 | RN17, RN21 | tabla `devolucion_venta` por turno y forma de pago |
| `efectivo_esperado` | DECIMAL(12,2) | MCC-CU02/CU05 | RN21, RF6 | `calcularEfectivoEsperado`; no se envía antes del conteo |
| `ventas_forma_pago` | OBJETO/LISTA | MCC-CU02/CU03 | RN7, RF8 | `pago_recibo` agrupado |
| `devoluciones_ventas` | DECIMAL(12,2) | MCC-CU02/CU03 | RN17, RF7 | resta de ventas brutas |
| `ingresos_contado` | DECIMAL(12,2) | MCC-CU02/CU03 | RF7 | ventas en efectivo menos devoluciones en efectivo |
| `ventas_departamento` | LISTA | MCC-CU02/CU03 | RN5, RF7 | detalle histórico por departamento |
| `impuestos` | DECIMAL(12,2) | MCC-CU02/CU03 | RN16, RF7 | IVA desglosado del renglón |
| `pagos_creditos` | DECIMAL(12,2) | MCC-CU02/CU03 | RN6, RF7 | abonos del turno |
| `formato_salida` | ENUM IMPRESORA/PDF | MCC-CU04 | RF15 | ruta de comprobante |
| `efectivo_contado` | DECIMAL(12,2) | MCC-CU05 | RN22, RF10 | captura a ciegas en `VistaCorte` |
| `diferencia` | DECIMAL(12,2) | MCC-CU05 | RN23, RF10 | `evaluarCierre` |
| `tipo_ajuste` | ENUM FALTANTE/SOBRANTE/NINGUNO | MCC-CU05 | RN23, RF10/RF11 | movimiento automático de ajuste |
| `saldo_favor_inventario` | DECIMAL(12,2) | MCC-CU02/CU03/CU05 | RN10 | sobrante resguardado para revisión |
| `alerta_merma_inventario` | BOOL | MCC-CU03/CU05 | RN10 | verdadero ante sobrante |
| `recibos_pendientes` | INT | MCC-CU05 | RN30, RF9 | bloquea el cierre con msj3 |
| `efectivo_en_caja` | DECIMAL(12,2) | RN28 | RN28, RF13 | `evaluarLimiteEfectivo` |
| `limite_excedido` | BOOL | RN28 | RN28, RF13 | acción PERMITIR, AVISAR o BLOQUEAR |
| `filtro_fecha`, `filtro_caja`, `filtro_empleado` | FECHA/INT/INT | MCC-CU08 | RN11, RF14 | histórico; empleado solo ve los suyos |
| `lista_cortes` | LISTA | MCC-CU08 | RN29, RF14 | cortes cerrados en solo lectura |

Variables agregadas por la enmienda y justificadas: `total_terminal` y `diferencia_tarjeta` (RN24), `tolerancia_diferencia`, `modo_cierre`, `modo_limite_efectivo`, `monto_limite_efectivo`, `mensaje_limite_efectivo` (MCC-CU06), `autorizado_por` y `motivo_autorizacion` (RN27), `idempotency_key` (RNF7).

## Variables MR, módulo de reportes

| Variable | Tipo | CU | RN/RF | Dónde se usa |
|---|---|---|---|---|
| `periodo` | ENUM | MR-CU09 | RN8, RF18 | `resolverPeriodo`; abre en `SEMANA_ACTUAL` |
| `fecha_desde`, `fecha_hasta` | DATE | MR-CU09/CU10/CU11 | RN8, RF18 | validación sin fechas futuras |
| `caja_filtro` | VARCHAR, id o TODAS | MR-CU09 | RN9/RN10, RF19 | filtros SQL de reportes |
| `ventas_totales`, `ganancia` | DECIMAL(12,2) | MR-CU09 | RN1/RN2/RN17, RF16 | ganancia solo administrador |
| `num_ventas` | INT | MR-CU09 | RN1/RN14, RF16 | recibos con pago completado |
| `recibo_promedio` | DECIMAL(12,2) | MR-CU09 | RN14, RF16/RF22 | 0.00 sin ventas |
| `serie_ventas` | LISTA | MR-CU09 | RF16 | puntos día/importe para gráfica |
| `ventas_empleado` | LISTA | MR-CU09 | RF16 | ventas por cajero |
| `ventas_departamento` | LISTA | MR-CU09 | RN5/RN16, RF16 | con porcentaje del total |
| `hay_ventas` | BOOL | MR-CU09 | RF22 | mensaje de periodo sin ventas |
| `clientes` | LISTA | MR-CU10 | RN4, RF17 | folio, nombre, número y acumulado |
| `hay_clientes` | BOOL | MR-CU10/CU11 | RF23 | deshabilita exportación |
| `formato_export` | ENUM XLSX/CSV | MR-CU11 | RN12, RF24 | Excel real con ExcelJS; CSV UTF-8 con BOM |
| `nombre_archivo` | VARCHAR | MR-CU11 | RF24 | `abarrotec_ventas_por_cliente_AAAA-MM-DD` |
| `registros_exportados` | INT | MR-CU11 | RN12, RF21 | bitácora de exportación |

## Cumplimiento RN, RF y RNF en código

- **RN1, RN9:** consultas solo con `PAGO_COMPLETADO`, por `fecha_hora_pago`, turno y caja.
- **RN2, RN3, RN5, RN16:** `detalle_recibo` congela costo, precio público, departamento e IVA.
- **RN4:** ventas por cliente excluye `cliente_id IS NULL` (público en general).
- **RN6:** abonos en tabla propia por turno; no se suman como venta nueva.
- **RN7, RN25:** pagos por forma; aprobación obligatoria en tarjeta por restricción SQL.
- **RN8:** `resolverPeriodo` rechaza intervalo invertido o futuro.
- **RN10:** corte del día bloqueado con turnos abiertos; sobrante con saldo a favor y alerta.
- **RN11, RN12:** autorización por rol en API; exportación solo administrador y con bitácora.
- **RN13, RNF8, RNF24:** dinero en centavos enteros y DECIMAL como string.
- **RN14:** promedio protegido contra división entre cero.
- **RN17:** devoluciones restan en la fecha en que ocurren.
- **RN18, RN19:** unicidad de turno abierto en base de datos; fondo no negativo.
- **RN20, RN21:** motivo obligatorio; fórmula de efectivo esperado probada.
- **RN22:** la validación de cierre no envía el efectivo esperado.
- **RN23, RN27, RN29, RN30:** ajuste automático, autorización del administrador, corte inmutable y bloqueo por pendientes.
- **RN24:** diferencia contra total de terminal.
- **RN26:** corte del día solo sin turnos abiertos.
- **RN28:** límite evaluado como servicio interno, no como caso de uso.
- **RNF4, RNF21, RNF22:** roles en servidor y bitácora de denegaciones/exportaciones.
- **RNF6, RNF7, RNF15:** cierre transaccional e idempotente; sin endpoint para editar cortes cerrados.
- **RNF18, RNF19, RNF29:** índices de reporte e histórico; consultas agregadas.
- **RNF28, RNF31:** mensajes de estado vacío e intervalo inválido.

## Pendientes honestos

1. Sesión real: `req.usuario` debe venir del módulo de acceso. Los encabezados `x-usuario-*` solo sirven en desarrollo local.
2. Contraseña del administrador: se verifica en formato `scrypt:sal:hash`; si el equipo usa bcrypt u otro, se adapta `verificarContrasenaAdmin`.
3. Sucursal: el esquema MCC/MR trabaja por caja. Si esta iteración incluye tres sucursales, se agrega `sucursal_id` a caja, turno, recibo y corte antes de sembrar datos.
4. Ganancia: se calcula sin IVA en precio y costo, `(precio_publico - precio_costo) / (1 + tasa_iva) * cantidad`. Confirmar con el equipo.
5. Impresora térmica: la ruta entrega el comprobante; el adaptador ESC/POS se conecta después sin recalcular importes.
