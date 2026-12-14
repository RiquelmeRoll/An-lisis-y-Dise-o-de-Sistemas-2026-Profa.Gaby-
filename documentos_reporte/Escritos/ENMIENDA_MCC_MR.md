# Abarrotec — Enmienda de codificación MCC/MR

**Módulos:** MCC, módulo de corte de caja · MR, módulo de reportes  
**Etapa:** codificación de la aplicación web  
**Equipo:** García Osornio Ángel · Ramírez Nolasco Alan Gabriel · Riquelme Cuéllar Laura Sofía  
**Revisión:** profesora Gabriela de Jesús López Ruiz  
**Base revisada:** correcciones manuscritas de casos de uso, clases y secuencia; requisitos finales de corte y reportes; diagramas de ambos módulos; repositorio del proyecto; documentación pública de Eleventa.

> Esta enmienda no cambia el alcance por capricho: corrige la forma de modelar, conserva la trazabilidad existente y convierte cada corrección en una decisión de código comprobable. Cuando una anotación manuscrita admite dos lecturas, se marca como **decisión propuesta** y no como hecho.

## 1. Dictamen breve

El problema principal no es que falten funciones. Corte y reportes ya cubren lo esencial de un punto de venta tipo Eleventa: turno, fondo, dinero en caja, entradas y salidas, cierre con conteo, historial, corte del día, reporte por periodo y ventas por cliente exportable.

El problema es de **consistencia**:

1. Los casos de uso mezclan objetivos del actor con reglas internas. El ejemplo claro es «aplicar límite de efectivo»: nadie entra a la aplicación web a “aplicar un límite”; es una regla que se evalúa al cobrar o registrar efectivo.
2. El diagrama de clases usa términos y métodos que no coinciden con RF, CU y diagrama de secuencia.
3. La secuencia de cerrar turno tiene demasiados objetos, numeración que continúa entre partes y métodos que no existen en la clase correspondiente.
4. La especificación de MCC-CU05 no dice dónde está el botón, qué dinero se captura, qué texto exacto muestra cada mensaje ni qué actor ejecuta cada paso.
5. El repositorio todavía no contiene la aplicación React/Express; contiene SQL y diccionarios. Además, los SQL de corte y reportes no coinciden entre sí ni con el modelo global de tres sucursales.

Por eso la enmienda se ordena así: **primero se congela el lenguaje, después se codifica**. Si se programa antes de corregir nombres, métodos y reglas, el código heredará las inconsistencias del diagrama.

## 2. Correcciones de la profesora convertidas en reglas de trabajo

| Corrección observada | Interpretación aplicada | Cambio concreto |
|---|---|---|
| «minúscula» en *Corte* y *Reportes*; «corte de caja» completo | En títulos descriptivos se escribe **módulo de corte de caja** y **módulo de reportes**. | Se usa MCC para módulo de corte de caja y MR para módulo de reportes; no se abrevia «corte» cuando significa corte de caja. |
| «esto va en el diagrama de clases» sobre la herencia del administrador | La generalización de actores se modela en clases, no como nota en casos de uso. | `Usuario` es clase abstracta; de ella heredan `Administrador`, `EmpleadoDeConfianza` y `Empleado`. En casos de uso cada actor se asocia solo a lo que puede ejecutar. |
| «no va» sobre los recuadros internos; MCC y MR escritos al margen | No se anidan módulos dentro del límite del sistema en un solo diagrama confuso. | Dos diagramas separados: MCC y MR. El único límite es **aplicación web Abarrotec**. |
| «¿exportar reporte de ventas por cliente?» | El nombre debe decir qué se exporta. | MR-CU11 pasa a llamarse **Exportar reporte de ventas por cliente**. |
| «no se puede usar conectores lógicos en C.U.» y «¿por qué extend CU4?» | Las líneas punteadas `«extend»` se usaron como si fueran asociaciones o flujo. | Se eliminan todos los `«extend»` de MCC/MR. Imprimir y exportar son objetivos directos del actor; su carácter opcional se describe en la trayectoria, no con un conector. |
| «¿sería C.U. o sólo se considera en regla de negocio?» sobre aplicar límite | Es regla de negocio y servicio interno, no caso de uso. | MCC-CU07 queda **retirado como caso de uso** y se conserva el número para no romper referencias. Su comportamiento vive en RN28, RF13 y `ServicioLimiteEfectivo.evaluarIngreso()`. |
| «mal elaborado», «los términos usados no coinciden mucho con RF, CU, DSec.» | El diagrama de clases debe ser legible y usar el mismo vocabulario. | Se reduce a las clases que participan en MCC/MR y a métodos reales de la secuencia. Fuera patrones decorativos que no se van a codificar en esta iteración. |
| «¿dónde están RN's? colocar los más relevantes en DC» | Cada regla relevante debe verse junto a la clase que la hace cumplir. | Notas RN junto a `Turno`, `ConfiguracionCorte`, `CorteCaja`, `ReporteVentas` y `VentasPorCliente`. |
| «los métodos de la clase deben coincidir con los mensajes en el diagrama de secuencia» | Un mensaje de secuencia es una llamada a un método existente. | La tabla de métodos de la sección 6 es la fuente única para clases, secuencia y código. |
| «aplicación web» en vez de «el sistema» | Abarrotec es una aplicación web React/Express/MySQL. | En especificaciones se escribe «la aplicación web Abarrotec» y se indica la ruta de pantalla. |
| «¿dónde está ubicado este botón?», «¿de qué? ¿dinero?» | Las entradas deben ubicarse en la interfaz y nombrar el dato. | MCC-CU05 indica: menú **Corte de caja → Turno activo → Cerrar turno**, esquina superior derecha; se captura efectivo físico contado y total del lote de terminal bancaria. |
| «no se colocan aquí sino enfrente», «van en Fuente», «¿qué indica tu RN?» | Los códigos RN/RNF no deben interrumpir cada paso; la fuente los reúne y una tabla explica su significado. | En trayectorias se escribe el comportamiento en lenguaje del negocio. Los códigos quedan en **Fuente** y en la matriz de trazabilidad. |
| «se debe indicar el actor», «¿porque 4 trayectorias?», «pero qué dice» | Cada paso nombra actor o aplicación web; cada mensaje se cita completo. | MCC-CU05 se reescribe en la sección 7. Las cuatro trayectorias se justifican: dos modos de cierre y dos bloqueos. |
| «deben colocar su tabla de mensajes», «¿qué es el mensaje?» | Mensaje es el texto que la vista muestra al actor, con disparador y ubicación. | Tabla de mensajes msj1–msj5 con texto, momento y pantalla. |
| «¿porque hay muchos objetos? 1 identidad, vista, controlador, modelo» | La secuencia académica se reduce a cuatro líneas de vida. | Actor, `:VistaCorte`, `:ControladorCorte` y `:Turno` como modelo. Repositorios, configuración y bitácora quedan dentro del modelo/servicios y se detallan en arquitectura, no como objetos del diagrama. |
| «los métodos se colocan enumerado a partir del 1», «arriba de la flecha», «derivan de su diagrama de clase… sería de la clase Turno» | Numeración local, métodos sobre la flecha de llamada y retorno debajo de la flecha punteada. | Secuencia MCC-CU05 renumerada 1–12; `cerrarTurno()` pertenece a `Turno`. |
| «¿cómo se llama su BD?» sobre `BDA` | Nada de siglas sin definir. | La base se llama **AbarrotecBD** en despliegue; en la secuencia no aparece como objeto. |

## 3. Alcance enmendado

### 3.1 MCC — módulo de corte de caja

| ID | Caso de uso | Actor que lo inicia | Resultado |
|---|---|---|---|
| MCC-CU01 | Abrir turno y registrar fondo de caja | Empleado, empleado de confianza, administrador | Turno abierto en una caja, con fondo inicial ≥ $0.00. |
| MCC-CU02 | Consultar corte de caja | Empleado, empleado de confianza, administrador | Corte del turno visible según rol; ganancia solo para administrador. |
| MCC-CU03 | Consultar corte del día | Empleado de confianza, administrador | Consolidado del día solo si no quedan turnos abiertos. |
| MCC-CU04 | Imprimir corte de caja | Empleado, empleado de confianza, administrador | Comprobante impreso o PDF, sin modificar el corte. |
| MCC-CU05 | Cerrar turno | Empleado, empleado de confianza, administrador | Turno cerrado, corte de caja inmutable e histórico. |
| MCC-CU06 | Configurar corte de caja | Administrador | Modo de cierre, tolerancia y límite de efectivo guardados. |
| MCC-CU07 | ~~Aplicar límite de efectivo en caja~~ | — | **Retirado como CU.** Se implementa como RN28 + RF13 dentro del cobro y de entradas de efectivo. |
| MCC-CU08 | Consultar cortes de caja cerrados | Empleado, empleado de confianza, administrador | Histórico en solo lectura, filtrado por fecha, caja y empleado según rol. |

### 3.2 MR — módulo de reportes

| ID | Caso de uso | Actor que lo inicia | Resultado |
|---|---|---|---|
| MR-CU09 | Consultar reporte de ventas | Empleado de confianza, administrador | Totales, número de ventas, recibo promedio, gráfica, ventas por empleado, departamento y forma de pago. |
| MR-CU10 | Consultar ventas por cliente | Empleado de confianza, administrador | Clientes registrados ordenables por folio, nombre, número de ventas, acumulado y ganancia según rol. |
| MR-CU11 | Exportar reporte de ventas por cliente | Administrador | Archivo `.xlsx` o CSV UTF-8 y registro en bitácora. |

Los números CU01–CU11 se conservan. Cambiarlos ahora rompería RF, RN, SQL y diagramas sin aportar nada; el prefijo MCC/MR resuelve la ambigüedad que señaló la profesora.

## 4. Qué se asimila de Eleventa y qué no

Eleventa se usa como **referencia funcional**, no como plantilla visual ni como fuente de reglas que contradigan a Abarrotec.

| Función Eleventa | Decisión en Abarrotec | Dónde vive |
|---|---|---|
| Corte de turno y corte del día con resumen automático | **Adoptar.** Ya estaba en MCC-CU02/CU03. | RF1–RF8 |
| No mostrar información del corte hasta realizarlo, por seguridad | **Adaptar.** En modo con ajuste, el efectivo esperado permanece oculto hasta capturar el conteo físico. Es el corte a ciegas de RN22. | MCC-CU05 |
| Dinero en caja = fondo + ventas en efectivo + abonos + entradas − salidas − devoluciones | **Adoptar tal cual.** Tarjeta, transferencia y cheque no son dinero en caja. | RN21, RF6 |
| Entradas y salidas con motivo; historial del turno | **Adoptar.** Motivo obligatorio y monto > $0.00. | RN20 |
| Configurar si se solicita el dinero al cerrar | **Adoptar** como modo con ajuste / sin ajuste. | MCC-CU06, RF11 |
| Límite de efectivo: ignorar, advertir o no permitir | **Adoptar** como Desactivado, Solo avisar, Bloquear, con mensaje configurable. No es caso de uso. | RN28, RF12–RF13 |
| Historial de cortes por fecha, cajero y caja; duración del turno | **Adoptar y completar.** Se agregan duración y filtros fecha/caja/empleado. | MCC-CU08 |
| Clientes con más ventas y más ganancia dentro del corte | **Adoptar como bloque del corte**, visible según rol; no crea un CU nuevo. | RF7 ampliado |
| Reporte de ventas con periodo por defecto semana actual, gráfica, ventas por forma de pago | **Adoptar.** Periodos de Abarrotec se conservan: diario, semana actual, quincenal, mes actual, mes anterior, bimestral, semestral, año actual y personalizado. | MR-CU09, RF16–RF19 |
| Ventas por cliente ordenables y exportación a Excel | **Adoptar.** Abarrotec agrega CSV UTF-8, restricción por rol y bitácora. | MR-CU10/CU11 |
| Roles y permisos por cajero; supervisor autoriza una acción puntual | **Adaptar.** Roles fijos de Abarrotec más autorización del administrador con contraseña y motivo solo para la diferencia fuera de tolerancia. | RN11, RN27, RNF4 |
| Exportar corte a Excel, comparar contra periodo anterior, avisos por correo | **Mejora posterior.** No entra en esta enmienda para no mover el alcance durante codificación. | Backlog futuro |
| Operación de escritorio Windows y licencia local | **No adoptar.** Abarrotec es aplicación web; Windows es solo un cliente posible con navegador. | RNF14/RNF30 reescritos |

Fuentes Eleventa consultadas: [módulo de corte](https://eleventa.com/aprender/cortes), [configuración del corte de caja](https://eleventa.com/aprender/corte-de-caja), [entradas y salidas](https://eleventa.com/aprender/entradas-y-salidas), [límite de efectivo](https://eleventa.com/aprender/limitar-efectivo-en-caja), [historial de cortes](https://eleventa.com/aprender/historial-de-cortes), [reporte de ventas](https://eleventa.com/aprender/reporte-de-ventas) y [ventas por cliente](https://eleventa.com/aprender/reporte-ventas-por-cliente).

## 5. Reglas de negocio que gobiernan el código

Las RN1–RN30 se conservan. Para codificar, estas son las que deben tener prueba automática sí o sí:

- **RN1/RN9:** solo cuenta como venta el recibo con pago completado, en la fecha, turno y caja del cobro.
- **RN2/RN3:** costo, precio, departamento e IVA se congelan en el renglón al cobrar; cambiar precios no reescribe historia.
- **RN6:** venta a crédito y abono no se duplican; el abono es recuperación, no venta nueva.
- **RN8:** intervalo válido, sin fechas futuras.
- **RN10:** reporte y corte del día concilian; toda diferencia deja bitácora.
- **RN11/RN12:** empleado sin acceso a reportes; empleado de confianza consulta sin ganancia ni exportación; solo administrador exporta datos de clientes.
- **RN13:** dinero en MXN, precisión completa al sumar y redondeo a dos decimales solo al presentar o exportar.
- **RN18/RN19:** un turno abierto por caja y por empleado; fondo inicial ≥ $0.00.
- **RN20/RN21:** movimientos con motivo; efectivo esperado con la fórmula de la sección 4.
- **RN22/RN23:** conteo a ciegas; sobrante y faltante se registran sin alterar ventas.
- **RN24/RN25:** total de terminal contra pagos con tarjeta; número de aprobación obligatorio.
- **RN26:** corte del día solo con todos los turnos cerrados.
- **RN27:** diferencia fuera de tolerancia exige contraseña y motivo del administrador.
- **RN28:** límite de efectivo en tres modos.
- **RN29:** corte cerrado inmutable; corrección posterior como ajuste independiente autorizado.
- **RN30:** no se cierra con recibos pendientes de pago en espera.

**Ajuste de redacción recomendado en RN10:** «se cobra al empleado» no debe programarse como descuento automático. En código se registra faltante, responsable del turno y autorización; cualquier cobro real es decisión administrativa fuera de la aplicación web. Lo mismo aplica al sobrante: queda como saldo a favor en caja y alerta de revisión, no como ingreso libre.

## 6. Clases y métodos: una sola verdad

### 6.1 Clases del diagrama corregido

`Usuario` (abstracta) → `Administrador`, `EmpleadoDeConfianza`, `Empleado` · `Caja` · `Turno` · `ConfiguracionCorte` · `MovimientoEfectivo` · `CorteCaja` · `ReciboVenta` · `PagoRecibo` · `ReporteVentas` · `VentasPorCliente` · `Bitacora`.

No entran en este diagrama: patrones de análisis, clasificación múltiple o dinámica, escenarios y demás figuras de estudio. Pueden vivir en un anexo de aprendizaje, pero no gobiernan el código de MCC/MR.

### 6.2 Métodos que deben coincidir en clases, secuencia y código

| Clase | Método | Regla que hace cumplir |
|---|---|---|
| `Turno` | `abrir(fondoInicial)` | RN18, RN19 |
| `Turno` | `validarCierre()` | RN30 |
| `Turno` | `calcularEfectivoEsperado()` | RN21 |
| `Turno` | `calcularDiferenciaTarjeta(totalTerminal)` | RN24 |
| `Turno` | `requiereAutorizacion(diferenciaEfectivo, diferenciaTarjeta)` | RN27 |
| `Turno` | `cerrarTurno(efectivoContado, totalTerminal, autorizacion)` | RN22, RN23, RN29 |
| `ConfiguracionCorte` | `obtenerModoCierre()`, `obtenerTolerancia()`, `evaluarLimite(efectivoEnCaja)` | RN23, RN27, RN28 |
| `CorteCaja` | `generarCorteDia(fecha, caja)`, `imprimir()`, `exportarPdf()` | RN26, RN29 |
| `ReporteVentas` | `generar(periodo, caja, rol)` | RN1, RN8, RN11, RN13, RN14, RN17 |
| `VentasPorCliente` | `consultar(orden, rol)`, `exportar(formato, administrador)` | RN4, RN11, RN12 |
| `Bitacora` | `registrar(evento, usuario, detalle)` | RN10, RN12, RN27, RN29 |

En la secuencia académica solo se dibujan actor, vista, controlador y `Turno`. Eso no significa que el backend tenga una sola clase: significa que el diagrama de secuencia muestra el contrato y la arquitectura interna se documenta aparte.

## 7. MCC-CU05 Cerrar turno, reescrito

| Campo | Descripción |
|---|---|
| Caso de uso | MCC-CU05 Cerrar turno |
| Versión | 1.1, enmienda por correcciones de revisión |
| Autor(es) | García Osornio Ángel, Ramírez Nolasco Alan Gabriel, Riquelme Cuéllar Laura Sofía |
| Revisión | Maestra Gabriela de Jesús López Ruiz |
| Estatus | En codificación |
| Actor(es) | Empleado, empleado de confianza o administrador que es dueño del turno abierto. El administrador además autoriza diferencias fuera de tolerancia. |
| Propósito | La aplicación web Abarrotec permite cerrar el turno mediante arqueo de efectivo a ciegas y conciliación del lote de terminal bancaria, registrar el ajuste por diferencia cuando el modo lo indica e inhabilitar nuevas ventas de esa sesión. |
| Entradas | 1) Pulsar **Cerrar turno**, ubicado en **Corte de caja → Turno activo**, esquina superior derecha. 2) Capturar el **efectivo físico contado** en el cajón. 3) Capturar el **total del cierre de lote de la terminal bancaria**. 4) Solo si la diferencia supera la tolerancia: contraseña del administrador y motivo de autorización. 5) Pulsar **Confirmar cierre**. |
| Salidas | Efectivo esperado, diferencia de efectivo, diferencia de tarjeta, movimiento automático de entrada por sobrante o salida por faltante cuando aplique, corte de caja cerrado en histórico y opción de imprimirlo. |
| Precondiciones | Sesión iniciada; turno en estado abierto en la caja; sin recibos pendientes de pago en espera; pagos con tarjeta con número de aprobación. |
| Postcondiciones | El turno queda cerrado una sola vez, aunque se repita la petición; no se registran nuevas ventas en esa sesión; el corte de caja queda inmutable y auditable. |
| Confirmación | Pulsar **Confirmar cierre** después de ver el resumen, o confirmar el cierre sin ajuste cuando así está configurado. |
| Tipo | Primario |
| Fuente | RF9, RF10; RN18, RN22, RN23, RN24, RN25, RN27, RN29, RN30; RNF4, RNF6, RNF7, RNF8, RNF15, RNF17. El significado de cada código está en la matriz de trazabilidad, no interrumpe la trayectoria. |

### 7.1 Tabla de mensajes

Un **mensaje** es el texto que la vista muestra al actor en un momento concreto. No es un método ni una llamada interna.

| ID | Texto exacto | Cuándo aparece | Dónde |
|---|---|---|---|
| msj1 | ¿Cuánto efectivo hay en caja? | Al abrir el cierre en modo con ajuste, antes de mostrar el efectivo esperado. | Ventana **Cerrar turno** |
| msj2 | ¿Está usted seguro que desea cerrar su turno? | En modo sin ajuste, antes de confirmar. | Ventana **Cerrar turno** |
| msj3 | No se puede cerrar el turno mientras existan recibos pendientes de pago en espera: {n}. | Si hay recibos en espera en la caja. | Ventana **Cerrar turno**, con enlace a recibos pendientes |
| msj4 | La diferencia supera la tolerancia configurada. Ingrese contraseña y motivo del administrador. | Si la diferencia de efectivo o tarjeta supera la tolerancia. | Ventana **Autorización del administrador** |
| msj5 | Turno cerrado correctamente y corte de caja guardado en histórico. | Al terminar el cierre. | Pantalla **Corte de caja**, con botones **Imprimir** y **Nuevo turno** |

### 7.2 Trayectorias

Hay cuatro porque se cruzan dos cosas distintas: el **modo configurado** (con ajuste o sin ajuste) y dos **bloqueos** (recibos pendientes y diferencia fuera de tolerancia). No son cuatro formas de hacer lo mismo.

**Principal, con ajuste**

1. El empleado pulsa **Cerrar turno** en Corte de caja → Turno activo.
2. La aplicación web valida que no existan recibos pendientes de pago en espera.
3. La aplicación web oculta el efectivo esperado y muestra msj1.
4. El empleado cuenta el efectivo físico, captura ese monto y el total del lote de terminal, y pulsa **Continuar**.
5. La aplicación web revela el efectivo esperado, calcula la diferencia de efectivo y concilia tarjeta contra los números de aprobación.
6. Si hay diferencia dentro de tolerancia, la aplicación web prepara una entrada por sobrante o una salida por faltante, sin modificar ventas.
7. El empleado pulsa **Confirmar cierre**.
8. La aplicación web cierra el turno, guarda el corte de caja en histórico, muestra msj5 y ofrece imprimir.

**Segunda, sin ajuste**

1. El empleado pulsa **Cerrar turno** con el modo sin ajuste configurado.
2. La aplicación web valida que no existan recibos pendientes y muestra msj2.
3. El empleado confirma y la aplicación web cierra el turno sin generar movimiento de ajuste, guarda el corte de caja y muestra msj5.

**Tercera, recibos pendientes**

1. El empleado pulsa **Cerrar turno**.
2. La aplicación web detecta uno o más recibos pendientes de pago en espera.
3. La aplicación web muestra msj3 con la cantidad y bloquea el cierre hasta cobrarlos o cancelarlos. El turno sigue abierto.

**Cuarta, diferencia fuera de tolerancia**

1. En el paso 5 de la principal, la diferencia de efectivo o de tarjeta supera la tolerancia configurada.
2. La aplicación web muestra msj4 y deja el cierre pendiente.
3. El administrador captura su contraseña y el motivo.
4. La aplicación web valida la autorización, la registra en bitácora y continúa en el paso 6 de la principal. Sin autorización válida, el turno no se cierra.

## 8. Secuencia corregida de MCC-CU05

Líneas de vida: **Empleado** (identidad), **:VistaCorte**, **:ControladorCorte**, **:Turno** (modelo). Métodos enumerados desde 1 y escritos sobre la flecha de llamada; retornos con flecha punteada y texto debajo. Todas las llamadas del controlador caen en métodos de `Turno` definidos en la sección 6.2.

1. Empleado → VistaCorte: `pulsarCerrarTurno()`
2. VistaCorte → ControladorCorte: `solicitarCierre(idTurno)`
3. ControladorCorte → Turno: `validarCierre()`; retorno: sin recibos pendientes, modo con ajuste; la vista muestra msj1 sin revelar el efectivo esperado.
4. Empleado → VistaCorte: `capturarConteo(efectivoContado, totalTerminal)`
5. VistaCorte → ControladorCorte: `registrarConteo(efectivoContado, totalTerminal)`
6. ControladorCorte → Turno: `calcularEfectivoEsperado()`
7. ControladorCorte → Turno: `calcularDiferenciaTarjeta(totalTerminal)`; retorno: esperado y diferencias.
8. Empleado → VistaCorte: `pulsarConfirmarCierre()`
9. VistaCorte → ControladorCorte: `confirmarCierre()`
10. ControladorCorte → Turno: `cerrarTurno(efectivoContado, totalTerminal, autorizacion)`; retorno: corte de caja guardado y msj5.

Las trayectorias segunda, tercera y cuarta se dibujan como fragmentos `alt`/`opt` sobre esta misma secuencia o como diagramas cortos separados, siempre renumerando desde 1. Nunca se continúa la numeración de una parte a otra.

El archivo PlantUML de esta secuencia está en `diagramas/04-secuencia-mcc-cu05.puml`.

## 9. Arquitectura interna para codificar

Stack del repositorio: React 18, Node.js 24, Express 5.3, MySQL 8.0.46 y Docker como propuesta de despliegue. La aplicación web se despliega con frontend, API y AbarrotecBD; la impresora térmica de 80 mm y el PDF son adaptadores de salida, no dueños de reglas.

```text
frontend/src/modulos/
  corte-caja/        VistaCorte, VistaHistorialCortes, VistaConfiguracionCorte
  reportes/          VistaReporteVentas, VistaVentasPorCliente
  comun/             dinero, fechas, mensajes, permisos

backend/src/modulos/
  corte-caja/
    corte.routes.js        ControladorCorte: HTTP, sesión, rol, DTO
    corte.service.js       casos MCC-CU01 a MCC-CU08
    turno.model.js         Turno y sus métodos de la sección 6.2
    corte.repository.js    SQL transaccional contra AbarrotecBD
    limite-efectivo.service.js   RN28, invocado al cobrar y al registrar efectivo
    impresion.service.js   comprobante PDF y ESC/POS
  reportes/
    reportes.routes.js     ControladorReportes
    reportes.service.js    MR-CU09 a MR-CU11
    reportes.repository.js consultas agregadas e índices
    exportador.service.js  XLSX y CSV UTF-8 en flujo, sin cargar todo en memoria
  comun/
    autenticacion, autorizacion, bitacora, errores, dinero
```

Reglas de implementación que no se negocian:

- **Dinero:** `DECIMAL` en MySQL y enteros de centavos o decimal exacto en Node. Nada de `float` para importes.
- **Transacción de cierre:** bloquear el turno con `SELECT ... FOR UPDATE`, validar recibos pendientes, calcular, insertar corte de caja, movimiento de ajuste y bitácora, y cerrar el turno en la misma transacción.
- **Idempotencia:** el cliente envía `Idempotency-Key` al confirmar cierre y al exportar; repetir la petición devuelve el mismo corte de caja, no crea otro.
- **Unicidad real:** un turno abierto por caja y por empleado se garantiza en base de datos, no solo en pantalla. En MySQL se logra con columnas generadas únicas para el turno abierto o con tabla de bloqueo por caja/empleado.
- **Autorización en servidor:** ocultar botones no basta. Ganancia, configuración, exportación y autorización de diferencia se validan en la API y se registran en bitácora cuando se deniegan.
- **Corte a ciegas de verdad:** antes del conteo, la API no envía el efectivo esperado al navegador. Ocultarlo con CSS no cumple RN22.
- **Inmutabilidad:** ningún endpoint actualiza un corte cerrado. Correcciones posteriores crean ajuste vinculado con autorización del administrador.
- **Reportes sin bloquear ventas:** consultas agregadas con índices por estado, fecha de pago, caja, turno y cliente; exportación en flujo.

### 9.1 Endpoints mínimos

| Método y ruta | Caso de uso | Notas |
|---|---|---|
| `POST /api/corte-caja/turnos` | MCC-CU01 | Fondo inicial; rechaza si ya hay turno abierto en caja o empleado. |
| `GET /api/corte-caja/turnos/actual` | MCC-CU02 | Resumen según rol; sin ganancia para no administradores. |
| `GET /api/corte-caja/dia?fecha=` | MCC-CU03 | 409 con cajas pendientes si quedan turnos abiertos. |
| `GET /api/corte-caja/cortes/{id}/comprobante` | MCC-CU04 | PDF o datos para impresora; no modifica el corte. |
| `POST /api/corte-caja/turnos/{id}/validacion-cierre` | MCC-CU05 | Recibos pendientes y modo; no revela esperado en modo con ajuste. |
| `POST /api/corte-caja/turnos/{id}/cierre` | MCC-CU05 | Conteo, total terminal, autorización si aplica, `Idempotency-Key`. |
| `GET/PUT /api/corte-caja/configuracion` | MCC-CU06 | Solo administrador para guardar. |
| `GET /api/corte-caja/cortes?desde=&hasta=&caja=&empleado=` | MCC-CU08 | Alcance según rol. |
| `GET /api/reportes/ventas?periodo=&desde=&hasta=&caja=` | MR-CU09 | Semana actual y todas las cajas por defecto. |
| `GET /api/reportes/ventas-por-cliente?orden=` | MR-CU10 | Sin ganancia para empleado de confianza. |
| `POST /api/reportes/ventas-por-cliente/exportacion` | MR-CU11 | Solo administrador; formato `xlsx` o `csv`; bitácora obligatoria. |

## 10. Brechas encontradas en el repositorio

Estas brechas se deben resolver antes o durante la primera iteración de código. No se ejecutó ni se modificó el contenido del repositorio; la revisión fue de lectura.

1. **No hay aplicación todavía.** El repositorio trae SQL, diccionarios y la tabla de tecnologías. React/Express están declarados, no codificados.
2. **Roles incompletos.** Los SQL de corte y reportes solo admiten administrador y empleado; falta empleado de confianza, central en RN11.
3. **Sucursal ausente en MCC/MR.** El modelo global habla de tres sucursales, pero corte y reportes no llevan sucursal. Decisión necesaria: filtrar por sucursal y caja, o declarar que esta iteración es de una sucursal.
4. **La venta no apunta al turno en el SQL de reportes.** Sin `id_turno` no se puede conciliar reporte contra corte de caja por turno como pide RN9/RN10.
5. **Pagos sin aprobación ni turno.** Falta número de aprobación de terminal en pagos de reportes y atribución de abonos y devoluciones a turno, caja y forma de pago.
6. **Cierre sin garantías en base de datos.** Faltan unicidad de turno abierto, unicidad de corte por turno, clave de idempotencia, estado del corte y restricciones de monto.
7. **Configuración sin singleton.** Nada impide varias filas de configuración de corte con valores contradictorios.
8. **Reporte de ventas por cliente sin periodo.** La vista y la exportación no reciben fechas ni caja; exportar “todo” contradice el uso por periodo y la protección de datos.
9. **Devoluciones que desaparecen.** Si un día solo hay devoluciones y ninguna venta, la vista diaria parte de ventas y puede omitir la deducción.
10. **Ganancia por definir con IVA.** Hay que fijar si la ganancia es precio sin IVA menos costo sin IVA, y documentarlo. Eleventa resta costo al precio de venta; Abarrotec desglosa IVA, así que no se puede copiar la fórmula sin pensar.
11. **Numeración global contra numeración de módulo.** El diccionario global numera corte y reportes distinto que MCC/MR y reutiliza RN con otros significados. La matriz de trazabilidad debe declarar qué numeración manda en esta enmienda: la de MCC/MR.

## 11. Requerimientos no funcionales medibles

Los RNF1–RNF31 se conservan, con criterio de aceptación para que no queden como deseos:

- **Rendimiento:** consultar corte o reporte responde en menos de 3 segundos en el percentil 95 con el volumen histórico de prueba; cerrar turno completa cálculo, validación y registro en menos de 3 segundos.
- **Concurrencia:** consultar reportes o generar un corte no bloquea el cobro en otras cajas.
- **Seguridad:** sesión autenticada, autorización por rol en API, contraseña del administrador verificada en servidor para RN27/RN29 y bitácora de denegaciones y exportaciones.
- **Fiabilidad:** cierre atómico e idempotente; importes exactos a centavos; totales de reporte iguales a totales de cortes cerrados para el mismo periodo y caja.
- **Usabilidad:** mensajes msj con texto completo, estados vacíos claros y error de intervalo de fechas sin ejecutar la consulta.
- **Portabilidad:** aplicación web usable en navegador actual sobre Windows; no se promete aplicación nativa de escritorio.
- **Robustez:** impresora no disponible ofrece PDF; fallo al exportar no deja archivo parcial ni registro falso en bitácora.

## 12. Orden de codificación recomendado

1. **Congelar lenguaje y datos:** MCC/MR, roles, sucursal, turno en venta/abono/devolución, garantías de cierre.
2. **MCC mínimo vendible:** abrir turno, consultar corte, cerrar turno con ajuste y sin ajuste, historial e impresión PDF.
3. **Configuración y límite:** MCC-CU06 y RN28 dentro del cobro y de entradas de efectivo.
4. **Corte del día y conciliación:** MCC-CU03 contra reportes.
5. **MR:** reporte de ventas, ventas por cliente y exportación con bitácora.
6. **Endurecimiento:** permisos, idempotencia, concurrencia, rendimiento e impresora térmica.

El detalle tarea por tarea, con criterio de aceptación, está en `backlog-codificacion.csv`. La trazabilidad CU–RF–RN–RNF–endpoint–prueba está en `matriz-trazabilidad.csv`.

## 13. Decisiones que necesitan confirmación del equipo

1. ¿Esta iteración opera una sucursal o las tres? Afecta esquema, filtros y corte del día.
2. ¿La ganancia se calcula sin IVA en precio y costo? Afecta MR-CU09, MR-CU10 y MCC-CU02.
3. ¿El empleado de confianza puede consultar corte del día y cortes de otros, como dice RF4, aunque no autorice diferencias? La enmienda asume que sí.
4. ¿La exportación de ventas por cliente respeta periodo y caja seleccionados? La enmienda asume que sí; exportar todo el histórico debe ser una acción separada y explícita.
5. ¿Impresión térmica ESC/POS en esta iteración o primero PDF? La enmienda recomienda PDF primero y adaptador térmico después.

Sin esas cinco respuestas se puede avanzar en MCC-CU01, MCC-CU02, MCC-CU05 y MCC-CU08. No conviene cerrar el esquema de reportes hasta responder sucursal, ganancia y periodo de exportación.
