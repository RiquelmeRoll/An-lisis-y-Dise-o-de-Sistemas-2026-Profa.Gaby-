# Diccionario de Términos - Abarrotec

| N° | Término | Descripción |
|---:|---|---|
| 1  | AbarroTec  | Sistema de punto de venta para una miniempresa con 3 sucursales. Módulos: Ventas, Clientes y Créditos, Productos e Inventario, Compras, Facturación, Corte y Configuración, más el módulo de inteligencia artificial.  |
| 2  | Abono  | Pago parcial o total que un cliente hace a su saldo de crédito (CU8). No puede ser mayor al saldo pendiente (RN9) y entra al corte de caja.  |
| 3  | Actor  | Entidad que interactúa con el sistema. En AbarroTec: Administrador, Cajero, Módulo de IA (actor del sistema), Proveedor y SAT/PAC (actores externos).  |
| 4  | Administrador  | Rol con acceso completo. Es el único que registra, modifica y da de baja usuarios (RN1), gestiona productos, proveedores, órdenes de compra, respaldos, sucursales y configuración, y confirma las sugerencias de la IA.  |
| 5  | Ajuste de inventario  | Corrección manual de la existencia de un producto, realizada desde la consulta de inventario (CU12). Queda registrada con usuario, fecha y hora (RNF18).  |
| 6  | Bajo stock  | Condición de un producto cuya existencia es menor o igual a su mínimo (RN21). No genera alerta si el producto no usa inventario o su mínimo es 0.  |
| 7  | Cajero  | Rol operativo del punto de venta. Cada cajero tiene permisos individuales (producto común, mayoreo, descuento, cobrar, cobrar a crédito, cancelar y devolver, facturar, etc.) según RN2.  |
| 8  | Cambio  | Diferencia entre lo que el cliente paga en efectivo ("Pagó con") y el total de la venta. Se calcula cuando la suma de pagos es igual o mayor al total (RN12).  |
| 9  | Cancelar venta  | Anular un ticket ya cobrado (CU6). Requiere permiso y deja registro de cajero, fecha y motivo (RN13). Reintegra la existencia y ajusta el corte. No aplica a ventas de un turno ya cortado.  |
| 10  | Casos de uso (CU1 a CU19)  | CU1 Iniciar sesión, CU2 Registrar usuario, CU3 Gestionar productos, CU4 Registrar venta, CU5 Cobrar venta, CU6 Cancelar venta o devolver, CU7 Registrar cliente, CU8 Registrar abono, CU9 Gestionar proveedores, CU10 Generar orden de compra, CU11 Recibir mercancía, CU12 Consultar inventario, CU13 Registrar entrada o salida de efectivo, CU14 Realizar corte, CU15 Emitir y cancelar factura, CU16 Configurar sistema, CU17 Alertar bajo stock y sugerir pedido, CU18 Analizar productos más y menos vendidos, CU19 Generar reportes financieros.  |
| 11  | Cliente  | Persona registrada en el sistema (CU7) para ventas a crédito, facturación y reportes por cliente. Una venta sin cliente asignado es venta de mostrador (RN8).  |
| 12  | Compras sugeridas  | Lista de productos por reabastecer, generada a partir de bajo stock, que sirve de base para crear órdenes de compra (RF16, CU10, CU17).  |
| 13  | Configuración  | Módulo del administrador (CU16): datos del negocio, formas de pago, comisión de tarjeta, impuestos, ticket, corte, unidades, dispositivos, servicios (compras, correo, recargas), respaldos y sucursales.  |
| 14  | Corte de caja  | Resumen del turno: ventas totales, ganancia, dinero en caja y ventas por forma de pago (RN20, CU14). Se imprime y permite cerrar turno. Sin ventas en el periodo muestra aviso.  |
| 15  | Crédito (forma de pago)  | Forma de pago en la que el cliente queda debiendo. Exige cliente con crédito autorizado (RN8) y que saldo actual + monto no exceda el límite (RN9).  |
| 16  | Crédito autorizado  | Marca del cliente que le permite comprar a crédito. Va acompañada de un límite de crédito.  |
| 17  | Departamento  | Agrupación de productos. Un producto pertenece a un departamento; por defecto "Sin departamento". El administrador puede crear, listar y eliminar departamentos (RF5).  |
| 18  | detalle_venta (entidad)  | Tabla MySQL con las líneas de una venta: producto, cantidad, precio, costo e importe.  |
| 19  | Devolución  | Regreso de uno o más artículos de una venta cobrada (CU6). Requiere permiso y motivo, reintegra existencia y ajusta el corte (RN13).  |
| 20  | DS-01 Registrar y Cobrar Venta  | Primer diagrama de secuencia (CU4 + CU5). Incluye captura de artículos, cobro, transacción atómica en InnoDB e impresión de ticket.  |
| 21  | DS-02 Alertar bajo stock y generar orden con IA  | Segundo diagrama de secuencia (CU17 + CU10). Detección de bajo stock, sugerencia explicable de la IA y creación de la orden de compra tras confirmación del administrador. Pendiente de desarrollar.  |
| 22  | DS-03 Realizar corte de caja  | Tercer diagrama de secuencia (CU14). Arqueo de caja y cierre de turno con ajuste por diferencia. Pendiente de desarrollar.  |
| 23  | Efectivo  | Forma de pago en dinero físico. Genera cambio cuando lo pagado supera el total.  |
| 24  | Estado de cuenta  | Consulta de movimientos de crédito de un cliente (compras a crédito y abonos), junto con el reporte de saldos (RF14, CU8).  |
| 25  | Existencia  | Cantidad actual de un producto en inventario. Baja con la venta y se reintegra si el artículo se elimina o la venta se cancela (RN7).  |
| 26  | Facturación  | Módulo que emite facturas con timbrado y archivos XML y PDF (CU15). Solo para clientes con datos fiscales completos y emisor con certificado .CER, llave .KEY y contraseña (RN18).  |
| 27  | Folio  | Número consecutivo único asignado a cada venta cobrada (RN6). En DS-01 se obtiene con SELECT ... FOR UPDATE sobre sucursal.ultimo_folio.  |
| 28  | Forma de pago  | Medio con el que se cobra: efectivo, tarjeta, crédito o pago mixto. Solo se pueden usar las habilitadas en Configuración (RN11).  |
| 29  | Ganancia %  | Porcentaje de utilidad sobre el costo; 20 por defecto. Precio de venta = costo + ganancia % (ejemplo: 67.00 + 20 % = 80.40, RN5).  |
| 30  | Granel  | Tipo de venta de un producto por peso o medida, en lugar de unidad o paquete. Se usa con báscula.  |
| 31  | Inventario  | Control de existencias por producto y sucursal. Incluye existencias, productos bajos, reporte de movimientos, kardex y ajustes (CU12).  |
| 32  | IVA  | Impuesto al Valor Agregado; 16 % por defecto en facturación (RN18, propuesta).  |
| 33  | Lifeline (línea de vida)  | Participante de un diagrama de secuencia. El patrón del proyecto es Actor → Vista → Controlador → Modelo → Entidad/BD, más servicio externo cuando aplica.  |
| 34  | Límite de crédito  | Monto máximo que puede deber un cliente. El saldo actual más el monto a crédito no puede excederlo (RN9).  |
| 35  | Mayoreo  | Precio especial de un producto para ventas al mayoreo. También es un permiso individual del cajero (RN2).  |
| 36  | Mensajes (msj1, msj2...)  | Mensajes del sistema numerados por caso de uso, siempre en español y con color distintivo (RNF2). Los campos obligatorios vacíos se marcan en rojo (RN24).  |
| 37  | Mínimo y máximo  | Niveles de existencia configurados por producto. Cuando la existencia es menor o igual al mínimo se considera bajo stock (RN21).  |
| 38  | Módulo de Compras  | Módulo que gestiona proveedores, listas de compras, compras sugeridas, órdenes de compra y recepción de mercancía. Debe estar habilitado y tener datos de contacto del negocio configurados (RN16).  |
| 39  | Módulo de IA  | Componente en Python 3.13 que detecta bajo stock, sugiere pedidos, identifica productos más y menos vendidos y genera reportes financieros. Solo lee datos y no ejecuta pedidos por su cuenta (RN22).  |
| 40  | Orden de compra  | Documento de pedido a un solo proveedor con productos que tengan proveedor asignado (RN14). Estados: Pendiente, Enviada, Recibida y Cancelada. Se envía por correo o se imprime (CU10).  |
| 41  | orden_compra (entidad)  | Tabla MySQL que almacena las órdenes de compra, su proveedor, sucursal, estado y total.  |
| 42  | Pago mixto  | Cobro que combina varias formas de pago hasta cubrir el total (RN12). En el diagrama son varios elementos en pagos[], cada uno por su rama.  |
| 43  | pago_venta (entidad)  | Tabla propuesta en DS-01 con cada pago de una venta: forma de pago, monto, referencia de aprobación y comisión. No está en el borrador SQL v0.2.  |
| 44  | Permisos  | Capacidades individuales de cada cajero (RN2). Sin permiso, el sistema oculta o bloquea la acción y muestra mensaje de permiso insuficiente. Se validan en el controlador (RNF5).  |
| 45  | Precio de costo  | Lo que le cuesta el producto al negocio. Se actualiza al recibir mercancía de una orden de compra (RN17).  |
| 46  | Precio de venta  | Precio al público: costo + porcentaje de ganancia (RN5). Si queda menor al costo, el sistema pide confirmación del administrador.  |
| 47  | Producto  | Artículo del catálogo con código de barras, descripción, tipo de venta, costo, ganancia, precio de venta, mayoreo, departamento, uso de inventario, existencia, mínimo, máximo y proveedor(es) (CU3).  |
| 48  | producto (entidad)  | Tabla MySQL del catálogo de productos, incluida su existencia.  |
| 49  | Producto Común  | Línea de venta libre (descripción, cantidad y precio) para algo no registrado. Solo si está habilitado y el cajero tiene permiso (RN4). No tiene id_producto ni usa inventario.  |
| 50  | Proveedor  | Empresa que surte productos al negocio. Es actor externo que recibe las órdenes de compra y se asigna a productos (CU9).  |
| 51  | Recibir mercancía  | Registro de la llegada de una orden de compra (CU11): suma la cantidad a la existencia, actualiza el precio de compra y pasa la orden a Recibida. No se puede recibir una orden Cancelada o ya Recibida (RN17).  |
| 52  | RF (requerimiento funcional)  | Capacidad que el sistema debe ofrecer, numerada RF1 a RF30 y ligada a un caso de uso, actor y reglas de negocio.  |
| 53  | RN (regla de negocio)  | Condición del negocio que el sistema debe cumplir, numerada RN1 a RN26. Cada una tiene un caso de cumplimiento y uno de no cumplimiento.  |
| 54  | RNF (requerimiento no funcional)  | Cualidad exigida al sistema (usabilidad, rendimiento, seguridad, integridad, disponibilidad, etc.), numerada RNF1 a RNF20 con un criterio de aceptación.  |
| 55  | Saldo actual  | Monto que un cliente debe a su crédito. Aumenta con ventas a crédito y disminuye con abonos.  |
| 56  | Salida de efectivo  | Retiro de dinero de la caja (CU13). Lleva cantidad y razón obligatorias; en pagos a proveedores se indica a quién se paga (RN25).  |
| 57  | Sucursal  | Local del negocio. Son 3 y deben poder agregarse más solo con configuración (RNF14). Cada venta, inventario y orden de compra pertenece a una sucursal (RN26, propuesta).  |
| 58  | Ticket  | Cuenta abierta con los artículos de una venta antes de cobrarse. Debe existir siempre al menos uno abierto (RN6); ya cobrado se imprime con folio, artículos, total, pago y cambio.  |
| 59  | Ticket pendiente  | Venta guardada con nombre (F6) para continuarla después, mientras se atiende otra con otro ticket (F5).  |
| 60  | Tipo de venta ("se vende")  | Forma en que se comercializa un producto: unidad, granel o paquete.  |
| 61  | Transparencia de la IA  | Las alertas y sugerencias de la IA muestran los datos en que se basan (existencia, mínimo y ventas consideradas) y requieren confirmación humana para actuar (RNF19).  |
| 62  | Trazabilidad  | Registro de usuario, fecha y hora en ventas, cancelaciones, ajustes de inventario y movimientos de efectivo, consultable en el reporte de movimientos (RNF18).  |
| 63  | Turno  | Periodo de trabajo de un cajero, desde que inicia sesión y abre caja hasta que hace el corte y lo cierra. Al iniciar se abre un ticket nuevo (RN6).  |
| 64  | Usuario activo o dado de baja  | Estado de una cuenta. Un usuario dado de baja no puede iniciar sesión (msj4 de CU1). Solo el administrador cambia este estado (RN1).  |
| 65  | venta (entidad)  | Tabla MySQL que guarda la venta cobrada: sucursal, folio consecutivo, usuario, cliente, total, ganancia y estado (Cobrada, Cancelada).  |
| 66  | Venta de mostrador  | Venta sin cliente asignado (RN8). No permite cobrar a crédito.  |
