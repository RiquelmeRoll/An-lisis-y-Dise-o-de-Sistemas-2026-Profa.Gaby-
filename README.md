# Abarrotec · desarrollo local

Node.js 24 y npm. Ejecutar `npm ci` y abrir dos terminales en la raíz.

1. Ejecutar `npm run demo` para datos ficticios. El directorio y la configuración se reinician al cerrar el servidor. Los comprobantes simulados se conservan.
2. Ejecutar `npm run dev` y abrir la URL local que imprime Vite.

Para persistencia, sustituir el primer comando por `npm run api` tras copiar `.env.example` a `.env` y configurar una base de desarrollo MySQL 8.0.46 ya preparada con el esquema v5. La primera línea del SQL elimina la base. No ejecutarlo sobre datos existentes. El servidor local escucha en 127.0.0.1:3001. Usar solo datos de prueba hasta integrar autenticación y autorización.

`npm test` verifica los contratos HTTP en memoria. `npm run build` compila la interfaz.

## API de desarrollo

El prefijo es `/api/v1`. Los módulos intercambian JSON a través de HTTP. Las respuestas incluyen `data` y `modo` (mysql o demo). Los errores incluyen `error.codigo` y, cuando corresponde, `error.campo`. Las escrituras requieren Content-Type application/json. Los importes se representan con cadenas decimales.

| Método y ruta | Contrato |
| --- | --- |
| GET /clientes | Directorio activo. La interfaz filtra nombre, teléfono y folio localmente. |
| POST /clientes | Alta con respuesta 201. |
| PUT /clientes/:id | Sustituye la ficha de contacto. Requiere la propiedad version de la última lectura. Los campos opcionales omitidos se vacían. |
| GET /clientes/:id/compras | Tickets con pago completado, ordenados por fecha de pago descendente. Incluye folio, fecha_hora_pago y total. |
| GET /clientes/:id/compras/:folio | Detalle de un ticket cobrado del cliente, incluso después de su baja. Requiere clientes.historial. Devuelve 404 si no pertenece al cliente o no está cobrado. |
| GET y PUT /clientes/:id/fiscal | Perfil compartido con Facturación. GET devuelve data vacío (objeto) si aún no existe perfil y 404 si el cliente no está activo o no existe. |
| GET y PUT /configuracion/:id/ticket | Diseño para próximos tickets. PUT requiere configuracion.ticket y nombre_negocio_ticket. Dirección, teléfono y mensaje omitidos se vacían. |
| GET /configuracion/:id | Devuelve nombre del negocio, IVA y formas de pago. La pantalla usa el registro inicial 1. |
| PUT /configuracion/:id | Enviar iva_tasa_default como texto, precios_incluyen_iva booleano y pagos completos con id_forma_pago y habilitada. |
| GET /facturacion/facturas?periodo=2026-11&tipo=por_venta | Consulta mensual. También admite global. |

Ejemplo de alta en `POST /api/v1/clientes`

```json
{"nombres":"Sol","apellidos":"Luna","telefono":"5500000000","correo_electronico":"sol@example.org","domicilio1":"Calle Centro 1"}
```

Los campos opcionales son domicilio2, colonia, municipio, estado_geografico, codigo_postal y notas. No se asignan permisos, saldo ni crédito desde esta ruta. Un identificador ausente devuelve 404, una validación fallida 422 y un fallo de servicio 503.

Ejemplo de actualización en `PUT /api/v1/clientes/1/fiscal`

```json
{"rfc":"XAXX010101000","razon_social":"Ejemplo","codigo_postal_fiscal":"01000","regimen_fiscal":"616","uso_cfdi":"S01"}
```

El perfil es independiente de los datos de contacto. El RFC admite 12 o 13 caracteres alfanuméricos y el código postal conserva cinco dígitos. La validación es de formato. No se consulta al SAT.

## Administración de Clientes

Para actualizar una ficha, conserva la cadena `version` que devuelve GET /clientes o el último POST o PUT. Envía la ficha completa con esa propiedad. Sin versión el servidor responde 428. Si otra persona cambió los datos de contacto, devuelve 409 con `error.codigo = FICHA_MODIFICADA` y `error.actual`. Compara los valores con la ficha original y el borrador antes de reenviar los datos elegidos con la nueva versión. No reintentes sustituyendo automáticamente la versión. Los cambios de crédito y datos fiscales usan rutas distintas y no intervienen en esta comparación.

Abre el historial y selecciona un folio. El detalle incluye fecha de pago, total y conceptos con la descripción actual del catálogo y la cantidad, precio unitario, tasa de IVA e importe de la venta. Si faltan renglones, se conserva el total del ticket y se muestra un aviso.

En la demo, Mateo Luna tiene un saldo de 125.00 y un límite de 500.00. Prueba un cambio de límite en su ficha. Para probar la baja, selecciona a Lucía Vega, revisa sus compras y confirma Dar de baja. El ticket 410 seguirá visible en Clientes retirados. Reiniciar la demo restaura los datos.

| Ruta bajo /api/v1/clientes | Comportamiento |
| --- | --- |
| GET /permisos | Capacidades del usuario actual para mostrar las acciones. |
| GET /retirados | Nombres, identificador y folio de clientes inactivos. |
| POST /:id/baja | Requiere `{"confirmado":true}`. Marca activo=0, conserva relaciones y devuelve 409 si hay deuda. |
| GET /:id/credito | Autorización, límite, saldo, disponible y fecha del último pago. |
| PUT /:id/credito | Ejemplo `{"tiene_credito_autorizado":true,"limite_credito":"500.00"}`. El límite activo debe ser positivo y cubrir el saldo. Desactivar lleva el límite y el disponible a cero sin modificar la deuda. |
| GET /exportar | JSON con campos, corte, cantidad, nombre y CSV UTF-8 del directorio activo completo, independientemente del filtro. No incluye notas, datos fiscales ni saldos. |

El equipo externo integra `crearApi(repo, autorizar)` con una función de servidor que recibe la solicitud y la capacidad, y devuelve true solo cuando la sesión está autorizada. Las capacidades propuestas son `clientes.baja`, `clientes.exportar`, `clientes.credito` y `clientes.historial`. Las dos primeras corresponden al administrador. La pantalla de baja requiere además consultar el historial. El historial autorizado incluye clientes retirados. En MySQL estas capacidades se deniegan por defecto hasta conectar al proveedor. La demo las habilita con datos ficticios. Esta integración no sustituye la autenticación general del POS.

## Diseño del ticket

En Configuración → Personalizar ticket, revisa la muestra a 58 u 80 mm y confirma el diseño. Imprimir prueba abre el diálogo del navegador con una muestra ficticia. El ancho afecta solo a la vista previa y la impresión de prueba. Selecciona el papel correspondiente en el controlador. El navegador no confirma la salida física.

La pantalla edita la configuración inicial 1. Ventas debe leer el diseño de su configuración antes de imprimir tickets nuevos. Los parámetros JSON incluyen nombre_negocio_ticket, direccion_ticket, telefono_ticket, rfc_ticket, mensaje_final, lineas_arriba y lineas_abajo (0 a 10), incluir_precio_unitario, descripcion_completa e imprimir_datos_cliente. Las opciones de formato omitidas se conservan.

La interfaz acepta PNG y JPEG hasta 5 MB y ajusta proporcionalmente la imagen a 384 × 192 píxeles como máximo. La API admite logo como PNG en URL de datos Base64, null para quitarlo u omisión para conservarlo. El servidor verifica el PNG y solo guarda la referencia en logo_ruta. La demo usa memoria. En MySQL, configura TICKET_LOGOS_DIR con la misma carpeta accesible por los servidores de la tienda. Por defecto se utiliza una carpeta bajo %LOCALAPPDATA%\Abarrotec\logos. Si el archivo no está disponible, el GET indica logo_no_disponible.

## Administración y red de cajas

En Configuración → Administración y red de cajas, registra un nombre y selecciona la configuración que compartirá. Asigna el equipo a la caja, elige su función, prueba la conexión y confirma. Desactivar una caja conserva sus relaciones. No se permite desactivar la caja asignada al equipo actual ni una con corte abierto.

La demo simula la principal en la caja 1. Para probar una adicional, elige la 2 o registra otra y usa `demo://principal`. Las asignaciones de la demo duran hasta el reinicio. El selector de Control de caja permite revisar otras cajas sin reasignar el equipo.

En MySQL, los nombres y asociaciones se guardan en las tablas v5 caja y configuracion_caja. Cada instalación conserva el rol y la dirección en `%LOCALAPPDATA%\Abarrotec\equipos` por proyecto y conexión. El proveedor externo debe conceder `configuracion.cajas` al administrador para gestionar la red. Conecta ese proveedor en server/index.js conservando los parámetros directorio y red.

Para enlazar dos instalaciones, configurar en sus servidores la misma clave aleatoria privada `CAJA_RED_CLAVE` de al menos 32 caracteres. En la adicional, `CAJA_PRINCIPAL_URL` es el origen autorizado de la principal, sin ruta ni barra final. Usar HTTPS en LAN. La aplicación de desarrollo continúa escuchando en 127.0.0.1. La publicación de la ruta de verificación en la LAN y la autorización de usuarios corresponden a la integración posterior.

| Ruta bajo /api/v1/configuracion/red | Contrato |
| --- | --- |
| GET / | Cajas, asignación local y destino permitido. |
| POST /cajas | Alta con nombre_caja e id_configuracion. |
| PUT /cajas/:id | Recibe activa y confirmado como booleanos. |
| POST /probar | Verifica rol (principal o adicional), id_caja y direccion para la adicional. |
| PUT / | Repite la verificación y guarda con confirmado=true. |
| GET /estado/:id | Devuelve operable y codigo. El módulo de sesión debe exigir operable=true para iniciar operaciones. |
| GET /principal | Verificación entre servidores con reto de un solo uso generado por la adicional. |

En modo MySQL se requiere asignar este equipo antes de evaluar cobros. Al validar la adicional se comprueba que el servidor remoto sea otra caja activa y comparta la identidad del servidor MySQL y la base. Las pruebas vencen en tres segundos para la petición remota. Ante errores o pérdida de conexión, no reintentar cobros automáticamente. Confirmar primero el resultado con Ventas.

## Control de caja y contrato con Ventas

En Configuración → Control de caja, el selector indica qué caja consultar y muestra las que comparten la regla. En demo, define el bloqueo en 1500.00 y compara la principal (1500.00) con la adicional (350.00). Actualizar saldo vuelve a consultar los movimientos sin registrar retiros.

| Ruta bajo /api/v1/configuracion | Uso |
| --- | --- |
| GET /cajas | Cajas activas vinculadas a una configuración. |
| GET /cajas/:id | Política, medios de pago, saldo y decisión actual por caja. |
| PUT /cajas/:id | Sustituye las reglas de efectivo y redondeo de la configuración compartida. |
| POST /cajas/:id/evaluar | Recibe `{"importe":"42.99","id_forma_pago":1}` y devuelve el estado y `cobro` con original, ajuste y total. No registra la venta. |

Ejemplo para guardar las reglas

```json
{"accion":"bloquear","monto":"1500.00","mensaje":"Registra un retiro","confirmado":true,"redondeo":{"direccion":"cliente","unidad":50,"medios":[1]}}
```

Acciones disponibles `desactivado`, `alertar` y `bloquear`. El umbral es inclusivo y positivo. El bloqueo y el redondeo requieren confirmación. Redondeo admite null para desactivar, dirección cliente (abajo), negocio (arriba) o cercano (empates arriba), unidad de 5, 10, 20, 25, 50 o 100 centavos y una lista de identificadores de medios. En el ejemplo, 42.99 pasa a 42.50 con ajuste -0.49. El esquema v5 almacena el criterio en tipo_redondeo con la convención R1:C:50:1 (C, N o M e identificadores separados por coma, máximo 30 caracteres).

Ventas debe consultar antes de cada operación, mostrar aviso cuando alerta sea true y continuar solo si venta_permitida es true. Con false se bloquea incluso si la forma de pago elegida no es efectivo. Con null no hay un saldo verificable. Tras el retiro volver a consultar. La decisión es puntual y corresponde a Ventas validar al confirmar y conservar el ajuste aplicado al cobro.

El saldo parte del fondo del único corte abierto, suma movimientos netos, pagos en EFECTIVO aprobados en ventas cobradas del corte y abonos en efectivo desde la apertura. Se asume que esos pagos y abonos no se duplican como entradas y que las devoluciones en efectivo se registran como salidas. Confirmar esta convención con Caja y Ventas antes de usar datos operativos.

## Facturación académica

En Facturación → Simulación, prueba el ticket 411 con Mateo Luna en modo demo. Para una global usa `501,502`. Despliega el resultado para simular su cancelación. Al reiniciar, una simulación vigente sigue reservando los mismos tickets dentro del simulador.

La base v5 es compartida. El simulador lee ventas cobradas y perfiles fiscales, calcula el total a partir de los tickets y excluye facturas activas individuales o globales. No escribe en MySQL ni reserva folios de caja. No hay integración con PAC, SAT o certificados. El equipo de autenticación administra inicio de sesión y permisos.

En Windows el archivo académico se guarda en `%LOCALAPPDATA%\Abarrotec\simulaciones`, en subcarpetas separadas por modo, ruta del proyecto y conexión. Usar un solo proceso por archivo local. Los documentos contienen datos del receptor. Se guarda una copia del PDF y XML en la emisión y se comprueba su SHA-256 al descargar. La cancelación actualiza el estado separado de los originales. Una copia dañada requiere recuperación.

Para entregar una simulación, abre el comprobante, confirma el destinatario y descarga el borrador .eml con PDF y XML. La aplicación registra la última preparación, sin enviar mensajes ni usar credenciales SMTP. El envío manual se realiza desde el cliente de correo.

En Por venta y Globales, filtra el mes por cliente, folio, ticket, UUID o estado. Exportar a Excel repite la consulta al generar el archivo. Esta acción requiere la capacidad externa `facturacion.exportar` en MySQL.

| Ruta bajo /api/v1/facturacion | Entrada y respuesta |
| --- | --- |
| POST /simulaciones | `{"tipo":"por_venta","id_cliente":2,"folios":[411]}` o `{"tipo":"global","folios":[501,502]}`. Devuelve 201 con id SIM, total y simulado=true. |
| GET /simulaciones | Lista de ejercicios, más recientes primero. |
| GET /simulaciones/tickets?frecuencia=semanal&fecha=2026-12-14 | Devuelve periodo y tickets cobrados disponibles. La fecha de pago se compara con el inicio incluido y el final excluido. |
| GET /simulaciones/:id/archivo/:formato | Descarga original pdf o xml en JSON con nombre, mime, base64 y sha256. |
| POST /simulaciones/:id/correo | Recibe destino y confirmado=true. Devuelve el borrador en Base64 y ultima_preparacion. |
| GET /facturas | periodo y tipo obligatorios. Admite busqueda, estado y formato=xlsx para exportar los resultados. |
| POST /simulaciones/:id/cancelacion | `{"motivo":"02"}`. Motivos 01 a 04. Para 01 incluir uuid_sustitucion sin prefijo SIM-. |

Se admiten hasta 100 folios distintos por ejercicio. El receptor individual necesita ficha fiscal y debe coincidir con el cliente del ticket si existe. Una simulación vigente impide reutilizar sus tickets (409) hasta cancelarla. Cada ticket necesita renglones de venta (422 si faltan).

En Global selecciona la fecha de referencia y la frecuencia diaria, semanal (lunes a domingo) o mensual. Marca los tickets para público en general. El POST incluye `fecha` (AAAA-MM-DD) y `frecuencia` para volver a validar la selección. La API sigue admitiendo folios sin periodo para clientes anteriores. El total procede de venta y los conceptos de detalle_venta con la descripción actual del producto.

Para verificar el flujo con Chrome instalado, ejecuta `npm run build` y después `node tests/facturacion.e2e.mjs`. La prueba usa servidores locales y datos de demostración.

## Integración MySQL en Windows

Para una conexión TLS configura `DB_CA` en el archivo .env con la ruta al certificado de la autoridad de MySQL. El certificado ayuda a autenticar conexiones nuevas con caching_sha2_password.

Para reproducir la prueba aislada establece `MYSQL_TEST_BIN` en PowerShell con la ruta absoluta a la carpeta bin del paquete oficial MySQL 8.0.46 y ejecuta `node --test tests/mysql.integration.js`. Necesita libre el puerto 33746. Arranca un proceso temporal en localhost, importa el esquema v5 sin la sentencia de borrado, verifica la API con datos sintéticos y retira su directorio. No usa .env. Sin esa variable la prueba se omite.

Diseño adaptado de [Berry v3.5.0](https://github.com/codedthemes/berry-free-react-admin-template/tree/v3.5.0/vite) con MUI, Roboto, Tabler y la paleta del tema. La interfaz se escribió para las tres maquetas de Abarrotec.
