# Diccionario de Datos - Abarrotec

| N° | Dato | Descripción |
|---:|---|---|
| 1  | sucursal.id_sucursal  | INT AUTO_INCREMENT, PK. Identificador de la sucursal (RN26).  |
| 2  | sucursal.nombre  | VARCHAR(100), obligatorio. Nombre de la sucursal.  |
| 3  | sucursal.direccion  | VARCHAR(200). Domicilio de la sucursal.  |
| 4  | sucursal.telefono  | VARCHAR(20). Teléfono de contacto.  |
| 5  | sucursal.ultimo_folio  | INT, obligatorio, default 0. Último folio de venta asignado; se bloquea con FOR UPDATE y se incrementa en cada cobro (RN6).  |
| 6  | sucursal.activa  | TINYINT(1), default 1. Indica si la sucursal está en operación; permite agregar sucursales solo con configuración (RNF14).  |
| 7  | usuario.id_usuario  | INT AUTO_INCREMENT, PK. Identificador del usuario.  |
| 8  | usuario.nombre_completo  | VARCHAR(120), obligatorio (*). Nombre completo del usuario (CU2).  |
| 9  | usuario.nombre_usuario  | VARCHAR(50), obligatorio (*), UNIQUE. Usuario para iniciar sesión; si ya existe se muestra msj3 (CU2).  |
| 10  | usuario.contrasena_hash  | VARCHAR(255), obligatorio (*). Contraseña guardada con hash; nunca en texto plano (RN23, RNF6).  |
| 11  | usuario.rol  | ENUM('Administrador','Cajero'), obligatorio (*). Rol del usuario (RN1).  |
| 12  | usuario.activo  | TINYINT(1), default 1. 1 = activo, 0 = dado de baja; un usuario de baja no inicia sesión (msj4 de CU1).  |
| 13  | usuario.id_sucursal  | INT, FK → sucursal.id_sucursal. Sucursal asignada al usuario (RN26).  |
| 14  | usuario.fecha_alta  | DATETIME, default CURRENT_TIMESTAMP. Fecha de registro del usuario.  |
| 15  | permiso_usuario.id_permiso_usuario  | INT AUTO_INCREMENT, PK. Identificador del permiso asignado (tabla propuesta).  |
| 16  | permiso_usuario.id_usuario  | INT, FK → usuario.id_usuario. Cajero al que se le concede el permiso (RN2).  |
| 17  | permiso_usuario.permiso  | ENUM('producto_comun','mayoreo','descuento','historial_ventas','entradas_salidas','cobrar','cobrar_credito','cancelar_devolver','eliminar_articulos','facturar','buscador','clientes','productos','inventario','otros'). Permiso individual; la existencia del registro indica que está concedido (RN2, RNF5).  |
| 18  | acceso_sesion.id_acceso  | INT AUTO_INCREMENT, PK. Identificador del registro de acceso (tabla propuesta).  |
| 19  | acceso_sesion.id_usuario  | INT, FK → usuario.id_usuario. Usuario que inició sesión (CU1).  |
| 20  | acceso_sesion.fecha_hora  | DATETIME, obligatorio. Fecha y hora del inicio de sesión (RNF18).  |
| 21  | departamento.id_departamento  | INT AUTO_INCREMENT, PK. Identificador del departamento.  |
| 22  | departamento.nombre  | VARCHAR(80), obligatorio, UNIQUE. Nombre del departamento; "Sin departamento" es el valor por defecto (RF5).  |
| 23  | producto.id_producto  | INT AUTO_INCREMENT, PK. Identificador interno del producto.  |
| 24  | producto.codigo_barras  | VARCHAR(50), obligatorio (*), UNIQUE. Código de barras que identifica al producto; si existe se muestra msj3 (RN3).  |
| 25  | producto.descripcion  | VARCHAR(200), obligatorio (*). Descripción del producto; se usa también en la búsqueda F10.  |
| 26  | producto.tipo_venta  | ENUM('unidad','granel','paquete'), obligatorio. Forma de venta del producto (campo "se vende").  |
| 27  | producto.precio_costo  | DECIMAL(10,2). Precio de compra; se actualiza al recibir mercancía (RN17).  |
| 28  | producto.ganancia_porcentaje  | DECIMAL(5,2), default 20.00. Porcentaje de ganancia sobre el costo (RN5).  |
| 29  | producto.precio_venta  | DECIMAL(10,2), obligatorio. Precio al público = costo + ganancia % (ej. 67.00 + 20 % = 80.40). Si es menor al costo se pide confirmación al administrador (RN5).  |
| 30  | producto.precio_mayoreo  | DECIMAL(10,2). Precio especial de mayoreo.  |
| 31  | producto.id_departamento  | INT, FK → departamento.id_departamento. Departamento del producto; por defecto "Sin departamento" (RF5).  |
| 32  | producto.usa_inventario  | TINYINT(1), default 1. Indica si el producto lleva control de existencia (RN7, RN21).  |
| 33  | producto.existencia  | DECIMAL(10,2), default 0. Cantidad actual; baja al cobrar y se reintegra al cancelar o devolver (RN7). Nota: RN26 pide inventario por sucursal; falta decidir si va aquí con id_sucursal o en una tabla inventario_sucursal.  |
| 34  | producto.minimo  | DECIMAL(10,2), default 0. Existencia mínima; con existencia ≤ mínimo hay bajo stock. Con 0 no genera alerta (RN21).  |
| 35  | producto.maximo  | DECIMAL(10,2), default 0. Existencia máxima deseada; referencia para sugerir la cantidad a pedir.  |
| 36  | producto.activo  | TINYINT(1), default 1. 0 = eliminado lógicamente para conservar el historial de ventas.  |
| 37  | proveedor.id_proveedor  | INT AUTO_INCREMENT, PK. Identificador del proveedor.  |
| 38  | proveedor.nombre_empresa  | VARCHAR(120), obligatorio (*). Nombre de la empresa proveedora (CU9).  |
| 39  | proveedor.representante  | VARCHAR(100). Nombre del representante o contacto.  |
| 40  | proveedor.telefonos  | VARCHAR(100). Teléfono(s) del proveedor.  |
| 41  | proveedor.correos  | VARCHAR(200). Correo(s) a los que se envía la orden de compra (RF17).  |
| 42  | proveedor.pagina_web  | VARCHAR(150). Página web del proveedor.  |
| 43  | proveedor.comentarios  | TEXT. Observaciones sobre el proveedor.  |
| 44  | proveedor.activo  | TINYINT(1), default 1. Si tiene órdenes de compra no se elimina, solo se desactiva (msj3 de CU9).  |
| 45  | producto_proveedor.id_producto  | INT, FK → producto.id_producto, PK compuesta. Producto que surte el proveedor (RF15).  |
| 46  | producto_proveedor.id_proveedor  | INT, FK → proveedor.id_proveedor, PK compuesta. Proveedor asignado al producto; necesario para incluirlo en una orden de compra (RN14).  |
| 47  | cliente.id_cliente  | INT AUTO_INCREMENT, PK. Folio del cliente.  |
| 48  | cliente.nombres  | VARCHAR(100), obligatorio (*). Único campo obligatorio en el alta rápida desde la venta (CU7).  |
| 49  | cliente.apellidos  | VARCHAR(100). Apellidos del cliente.  |
| 50  | cliente.telefono  | VARCHAR(20). Teléfono; se valida el formato (msj3 de CU7).  |
| 51  | cliente.correo  | VARCHAR(120). Correo electrónico; se valida el formato.  |
| 52  | cliente.domicilio_1  | VARCHAR(150). Calle y número.  |
| 53  | cliente.domicilio_2  | VARCHAR(150). Complemento del domicilio.  |
| 54  | cliente.colonia  | VARCHAR(80). Colonia.  |
| 55  | cliente.municipio  | VARCHAR(80). Municipio o alcaldía.  |
| 56  | cliente.estado  | VARCHAR(60). Entidad federativa.  |
| 57  | cliente.codigo_postal  | CHAR(5). Código postal del domicilio.  |
| 58  | cliente.notas  | TEXT. Observaciones sobre el cliente.  |
| 59  | cliente.credito_autorizado  | TINYINT(1), default 0. 1 = el cliente puede comprar a crédito (RN8).  |
| 60  | cliente.limite_credito  | DECIMAL(10,2), default 0. Máximo que puede deber; saldo actual + monto no debe excederlo (RN9).  |
| 61  | cliente.saldo_actual  | DECIMAL(10,2), default 0. Monto adeudado; sube con ventas a crédito y baja con abonos.  |
| 62  | cliente.fecha_ultimo_pago  | DATETIME. Fecha del último abono (CU8).  |
| 63  | cliente.rfc  | VARCHAR(13). RFC del cliente; dato fiscal para facturar (RN18).  |
| 64  | cliente.razon_social  | VARCHAR(150). Razón social para la factura (RN18).  |
| 65  | cliente.regimen_fiscal  | VARCHAR(5). Clave del régimen fiscal del cliente (RN18).  |
| 66  | cliente.uso_cfdi  | VARCHAR(5). Clave de uso de CFDI (RN18).  |
| 67  | cliente.codigo_postal_fiscal  | CHAR(5). Código postal del domicilio fiscal (RN18).  |
| 68  | cliente.activo  | TINYINT(1), default 1. 0 = cliente eliminado lógicamente.  |
| 69  | turno.id_turno  | INT AUTO_INCREMENT, PK. Identificador del turno del cajero (tabla propuesta).  |
| 70  | turno.id_usuario  | INT, FK → usuario.id_usuario. Cajero dueño del turno.  |
| 71  | turno.id_sucursal  | INT, FK → sucursal.id_sucursal. Sucursal donde se abrió el turno (RN26).  |
| 72  | turno.fecha_apertura  | DATETIME, obligatorio. Inicio del turno; ahí se abre el primer ticket (RN6).  |
| 73  | turno.fecha_cierre  | DATETIME. Cierre del turno al hacer el corte (CU14).  |
| 74  | turno.fondo_inicial  | DECIMAL(10,2), default 0. Efectivo con el que inicia la caja.  |
| 75  | turno.estado  | ENUM('Abierto','Cerrado'), default 'Abierto'. Estado del turno.  |
| 76  | venta.id_venta  | INT AUTO_INCREMENT, PK. Identificador de la venta.  |
| 77  | venta.id_sucursal  | INT, FK → sucursal.id_sucursal, obligatorio. Sucursal de la venta; sin sucursal no se registra (RN26).  |
| 78  | venta.folio  | INT, obligatorio, UNIQUE con id_sucursal. Folio consecutivo asignado al cobrar (RN6).  |
| 79  | venta.id_usuario  | INT, FK → usuario.id_usuario. Cajero que cobró (RNF18).  |
| 80  | venta.id_cliente  | INT, FK → cliente.id_cliente, NULL. Sin cliente = venta de mostrador (RN8).  |
| 81  | venta.id_turno  | INT, FK → turno.id_turno. Turno en que se cobró; define a qué corte pertenece (RN13).  |
| 82  | venta.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Fecha y hora del cobro (RNF18).  |
| 83  | venta.total  | DECIMAL(10,2), obligatorio. Total de la venta.  |
| 84  | venta.ganancia  | DECIMAL(10,2). Suma de (precio − costo) × cantidad de las líneas; alimenta el corte (RN20).  |
| 85  | venta.estado  | ENUM('Cobrada','Cancelada'). Estado de la venta; Cobrada al confirmar el pago.  |
| 86  | venta.notas  | VARCHAR(255). Notas capturadas en el cobro (F4).  |
| 87  | venta.motivo_cancelacion  | VARCHAR(255), NULL. Motivo si se cancela; obligatorio al cancelar (RN13).  |
| 88  | venta.id_usuario_cancelacion  | INT, FK → usuario.id_usuario, NULL. Cajero que canceló (RN13).  |
| 89  | venta.fecha_cancelacion  | DATETIME, NULL. Fecha y hora de la cancelación (RN13).  |
| 90  | detalle_venta.id_detalle_venta  | INT AUTO_INCREMENT, PK. Identificador de la línea de venta.  |
| 91  | detalle_venta.id_venta  | INT, FK → venta.id_venta, obligatorio. Venta a la que pertenece la línea.  |
| 92  | detalle_venta.id_producto  | INT, FK → producto.id_producto, NULL. Es NULL en Producto Común, que no tiene registro ni inventario (RN4).  |
| 93  | detalle_venta.descripcion  | VARCHAR(200). Descripción tal como se vendió; en Producto Común la captura el cajero.  |
| 94  | detalle_venta.cantidad  | DECIMAL(10,2), obligatorio. Cantidad vendida; se descuenta de existencia si el producto usa inventario (RN7).  |
| 95  | detalle_venta.precio_unitario  | DECIMAL(10,2), obligatorio. Precio de venta aplicado (normal o mayoreo).  |
| 96  | detalle_venta.costo_unitario  | DECIMAL(10,2). Costo al momento de la venta; permite calcular la ganancia.  |
| 97  | detalle_venta.importe  | DECIMAL(10,2), obligatorio. cantidad × precio_unitario.  |
| 98  | pago_venta.id_pago_venta  | INT AUTO_INCREMENT, PK. Identificador del pago (tabla propuesta, no está en el borrador SQL v0.2).  |
| 99  | pago_venta.id_venta  | INT, FK → venta.id_venta, obligatorio. Venta pagada.  |
| 100  | pago_venta.forma_pago  | ENUM('Efectivo','Tarjeta','Credito'), obligatorio. Forma de pago usada; el pago mixto genera varios registros (RN11, RN12).  |
| 101  | pago_venta.monto  | DECIMAL(10,2), obligatorio. Monto cubierto con esa forma de pago.  |
| 102  | pago_venta.referencia_aprobacion  | VARCHAR(30), NULL. Número de aprobación de la terminal externa; obligatorio en Tarjeta. Es lo único que se guarda de la tarjeta (RN10, RNF7).  |
| 103  | pago_venta.comision  | DECIMAL(10,2), default 0. Comisión por pago con tarjeta = monto × % configurado (RN15).  |
| 104  | devolucion_venta.id_devolucion  | INT AUTO_INCREMENT, PK. Identificador de la devolución (tabla propuesta).  |
| 105  | devolucion_venta.id_venta  | INT, FK → venta.id_venta. Venta de la que se devuelven artículos (CU6).  |
| 106  | devolucion_venta.id_detalle_venta  | INT, FK → detalle_venta.id_detalle_venta. Línea devuelta.  |
| 107  | devolucion_venta.cantidad  | DECIMAL(10,2), obligatorio. Cantidad devuelta; se reintegra a la existencia (RN7).  |
| 108  | devolucion_venta.motivo  | VARCHAR(255), obligatorio (*). Motivo de la devolución; sin él se muestra msj4 (RN13).  |
| 109  | devolucion_venta.id_usuario  | INT, FK → usuario.id_usuario. Cajero que realizó la devolución (RN13).  |
| 110  | devolucion_venta.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Fecha y hora de la devolución (RNF18).  |
| 111  | abono_cliente.id_abono  | INT AUTO_INCREMENT, PK. Identificador del abono (tabla propuesta).  |
| 112  | abono_cliente.id_cliente  | INT, FK → cliente.id_cliente, obligatorio. Cliente que abona (CU8).  |
| 113  | abono_cliente.id_usuario  | INT, FK → usuario.id_usuario. Cajero que registró el abono.  |
| 114  | abono_cliente.id_turno  | INT, FK → turno.id_turno. Turno al que entra el abono en el corte (RN20).  |
| 115  | abono_cliente.monto  | DECIMAL(10,2), obligatorio (*). Importe abonado; no puede exceder el saldo (RN9).  |
| 116  | abono_cliente.forma_pago  | ENUM('Efectivo','Tarjeta'), obligatorio (*). Forma con la que se pagó el abono.  |
| 117  | abono_cliente.saldo_anterior  | DECIMAL(10,2). Saldo antes del abono; se muestra en el comprobante.  |
| 118  | abono_cliente.saldo_nuevo  | DECIMAL(10,2). Saldo después del abono.  |
| 119  | abono_cliente.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Fecha y hora del abono (RNF18).  |
| 120  | movimiento_efectivo.id_movimiento_efectivo  | INT AUTO_INCREMENT, PK. Identificador de la entrada o salida de efectivo (tabla propuesta).  |
| 121  | movimiento_efectivo.id_turno  | INT, FK → turno.id_turno. Turno en que se registró (CU13).  |
| 122  | movimiento_efectivo.id_usuario  | INT, FK → usuario.id_usuario. Cajero que lo registró (RNF18).  |
| 123  | movimiento_efectivo.tipo  | ENUM('Entrada','Salida'), obligatorio. Sentido del movimiento.  |
| 124  | movimiento_efectivo.cantidad  | DECIMAL(10,2), obligatorio, > 0. Monto; con 0 no se guarda (RN25).  |
| 125  | movimiento_efectivo.razon  | VARCHAR(255), obligatorio. Comentario o razón del movimiento; sin él no se guarda (RN25).  |
| 126  | movimiento_efectivo.id_proveedor  | INT, FK → proveedor.id_proveedor, NULL. En salidas, proveedor al que se paga (RN25).  |
| 127  | movimiento_efectivo.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Fecha y hora del movimiento (RNF18).  |
| 128  | corte_caja.id_corte_caja  | INT AUTO_INCREMENT, PK. Identificador del corte (tabla propuesta).  |
| 129  | corte_caja.id_turno  | INT, FK → turno.id_turno. Turno que se corta (CU14).  |
| 130  | corte_caja.id_usuario  | INT, FK → usuario.id_usuario. Cajero que hizo el corte.  |
| 131  | corte_caja.id_sucursal  | INT, FK → sucursal.id_sucursal. Sucursal del corte (RN26).  |
| 132  | corte_caja.tipo  | ENUM('Cajero','Dia'). Corte de un cajero o corte del día (RF21).  |
| 133  | corte_caja.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Momento del corte.  |
| 134  | corte_caja.ventas_totales  | DECIMAL(10,2). Suma de las ventas cobradas, menos cancelaciones y devoluciones (RN20).  |
| 135  | corte_caja.ganancia  | DECIMAL(10,2). Ganancia total del periodo (RN20).  |
| 136  | corte_caja.total_efectivo  | DECIMAL(10,2). Ventas cobradas en efectivo.  |
| 137  | corte_caja.total_tarjeta  | DECIMAL(10,2). Ventas cobradas con tarjeta.  |
| 138  | corte_caja.total_credito  | DECIMAL(10,2). Ventas a crédito.  |
| 139  | corte_caja.total_abonos  | DECIMAL(10,2). Abonos de clientes recibidos en el turno.  |
| 140  | corte_caja.total_entradas  | DECIMAL(10,2). Suma de entradas de efectivo.  |
| 141  | corte_caja.total_salidas  | DECIMAL(10,2). Suma de salidas de efectivo.  |
| 142  | corte_caja.efectivo_esperado  | DECIMAL(10,2). Dinero en caja que calcula el sistema.  |
| 143  | corte_caja.efectivo_contado  | DECIMAL(10,2). Dinero contado físicamente por el cajero.  |
| 144  | corte_caja.diferencia  | DECIMAL(10,2). contado − esperado; se ajusta con entrada o salida justificada (RN20).  |
| 145  | orden_compra.id_orden_compra  | INT AUTO_INCREMENT, PK. Identificador de la orden de compra.  |
| 146  | orden_compra.numero_orden  | VARCHAR(20), UNIQUE. Número visible de la orden (CU10).  |
| 147  | orden_compra.id_proveedor  | INT, FK → proveedor.id_proveedor, obligatorio. Una orden pertenece a un solo proveedor (RN14).  |
| 148  | orden_compra.id_sucursal  | INT, FK → sucursal.id_sucursal, obligatorio. Sucursal que pide (RN26).  |
| 149  | orden_compra.id_usuario  | INT, FK → usuario.id_usuario. Administrador que la creó o confirmó.  |
| 150  | orden_compra.estado  | ENUM('Pendiente','Enviada','Recibida','Cancelada'). Una orden Recibida o Cancelada no se recibe de nuevo (RN17).  |
| 151  | orden_compra.origen  | ENUM('Manual','Sugerida_IA'). Indica si vino de la lista de compras o de una sugerencia de la IA confirmada (RN22).  |
| 152  | orden_compra.total  | DECIMAL(10,2). Total de la orden.  |
| 153  | orden_compra.fecha_creacion  | DATETIME, default CURRENT_TIMESTAMP. Fecha de creación.  |
| 154  | orden_compra.fecha_envio  | DATETIME, NULL. Fecha en que se envió por correo.  |
| 155  | orden_compra.fecha_recepcion  | DATETIME, NULL. Fecha en que se recibió la mercancía (CU11).  |
| 156  | detalle_orden_compra.id_detalle_orden_compra  | INT AUTO_INCREMENT, PK. Identificador de la línea de la orden (tabla propuesta).  |
| 157  | detalle_orden_compra.id_orden_compra  | INT, FK → orden_compra.id_orden_compra. Orden a la que pertenece.  |
| 158  | detalle_orden_compra.id_producto  | INT, FK → producto.id_producto. Producto pedido; debe tener proveedor asignado (RN14).  |
| 159  | detalle_orden_compra.cantidad  | DECIMAL(10,2), obligatorio. Cantidad pedida.  |
| 160  | detalle_orden_compra.precio_compra  | DECIMAL(10,2). Precio de compra; actualiza producto.precio_costo al recibir (RN17).  |
| 161  | detalle_orden_compra.importe  | DECIMAL(10,2). cantidad × precio_compra.  |
| 162  | movimiento_inventario.id_movimiento_inventario  | INT AUTO_INCREMENT, PK. Identificador del movimiento (tabla propuesta); base del kardex.  |
| 163  | movimiento_inventario.id_producto  | INT, FK → producto.id_producto. Producto afectado.  |
| 164  | movimiento_inventario.id_sucursal  | INT, FK → sucursal.id_sucursal. Sucursal del movimiento (RN26).  |
| 165  | movimiento_inventario.tipo  | ENUM('Venta','Devolucion','Cancelacion','Compra','Ajuste'). Origen del movimiento.  |
| 166  | movimiento_inventario.cantidad  | DECIMAL(10,2). Cantidad que entra (+) o sale (−).  |
| 167  | movimiento_inventario.existencia_anterior  | DECIMAL(10,2). Existencia antes del movimiento.  |
| 168  | movimiento_inventario.existencia_nueva  | DECIMAL(10,2). Existencia después del movimiento.  |
| 169  | movimiento_inventario.referencia  | VARCHAR(50). Folio de venta o número de orden relacionado.  |
| 170  | movimiento_inventario.id_usuario  | INT, FK → usuario.id_usuario. Usuario que lo originó (RNF18).  |
| 171  | movimiento_inventario.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Fecha y hora (RNF18).  |
| 172  | factura.id_factura  | INT AUTO_INCREMENT, PK. Identificador de la factura (tabla propuesta).  |
| 173  | factura.id_venta  | INT, FK → venta.id_venta, NULL. Venta facturada; NULL en factura global (RF22).  |
| 174  | factura.id_cliente  | INT, FK → cliente.id_cliente. Cliente con datos fiscales completos (RN18).  |
| 175  | factura.tipo  | ENUM('Venta','Global'). Tipo de factura (RF22).  |
| 176  | factura.uuid  | CHAR(36), UNIQUE, NULL. Folio fiscal asignado al timbrar.  |
| 177  | factura.subtotal  | DECIMAL(10,2). Importe antes de impuestos.  |
| 178  | factura.iva  | DECIMAL(10,2). IVA calculado; 16 % por defecto (RN18).  |
| 179  | factura.total  | DECIMAL(10,2). Total facturado.  |
| 180  | factura.estado  | ENUM('Timbrada','Cancelacion solicitada','Cancelada'). Una factura timbrada no se edita (RN19).  |
| 181  | factura.motivo_cancelacion_sat  | CHAR(2), NULL. Motivo SAT de cancelación, de 01 a 04 (RN19).  |
| 182  | factura.uuid_sustitucion  | CHAR(36), NULL. UUID de la factura que sustituye a la cancelada (RF23).  |
| 183  | factura.fecha_timbrado  | DATETIME. Fecha y hora del timbrado por el PAC.  |
| 184  | factura.ruta_xml  | VARCHAR(255). Ubicación del archivo XML.  |
| 185  | factura.ruta_pdf  | VARCHAR(255). Ubicación del archivo PDF.  |
| 186  | forma_pago.id_forma_pago  | INT AUTO_INCREMENT, PK. Identificador de la forma de pago (tabla propuesta).  |
| 187  | forma_pago.nombre  | VARCHAR(30), UNIQUE. Efectivo, Tarjeta o Crédito.  |
| 188  | forma_pago.habilitada  | TINYINT(1), default 1. Solo las habilitadas aparecen en la ventana Cobrar (RN11).  |
| 189  | forma_pago.comision_porcentaje  | DECIMAL(5,2), default 0. Comisión configurable; con 0 no genera comisión (RN15, por confirmar).  |
| 190  | configuracion.id_configuracion  | INT AUTO_INCREMENT, PK. Identificador del registro de configuración (tabla propuesta).  |
| 191  | configuracion.nombre_negocio  | VARCHAR(120). Nombre del negocio; se anexa a cada orden de compra (RN16).  |
| 192  | configuracion.contacto_negocio  | VARCHAR(200). Teléfono, correo y domicilio que se anexan a las órdenes de compra (RN16).  |
| 193  | configuracion.modulo_compras_habilitado  | TINYINT(1), default 0. Si es 0 se muestra aviso de función deshabilitada (RN16).  |
| 194  | configuracion.producto_comun_habilitado  | TINYINT(1), default 0. Permite usar Producto Común en ventas (RN4).  |
| 195  | configuracion.permitir_existencia_negativa  | TINYINT(1), default 0. Permite vender sin existencia suficiente (RN7).  |
| 196  | configuracion.bloquear_cobro_menor  | TINYINT(1), default 1. Bloquea el cobro si el efectivo es menor al total (RN12).  |
| 197  | configuracion.iva_porcentaje  | DECIMAL(5,2), default 16.00. IVA por defecto (RN18).  |
| 198  | configuracion.formato_moneda  | VARCHAR(10), default 'MXN'. Moneda MXN con símbolo $, miles con coma y decimal con punto (RNF17).  |
| 199  | configuracion.correo_compras  | VARCHAR(120). Cuenta de correo desde la que se envían órdenes de compra.  |
| 200  | configuracion.token_oauth_cifrado  | TEXT. Token de autorización OAuth del correo, cifrado; no se guarda contraseña (RN23).  |
| 201  | configuracion.archivo_cer  | VARCHAR(255). Certificado .CER del emisor para facturar (RN18).  |
| 202  | configuracion.llave_key_cifrada  | BLOB. Llave privada .KEY guardada cifrada (RN23, RNF6).  |
| 203  | configuracion.contrasena_key_cifrada  | VARCHAR(255). Contraseña de la llave, cifrada (RN18, RN23).  |
| 204  | configuracion.rfc_emisor  | VARCHAR(13). RFC del negocio emisor.  |
| 205  | respaldo.id_respaldo  | INT AUTO_INCREMENT, PK. Identificador del respaldo (tabla propuesta).  |
| 206  | respaldo.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Momento del respaldo; diario con retención mínima de 10 días (RNF10).  |
| 207  | respaldo.archivo  | VARCHAR(255). Ruta o nombre del archivo de respaldo.  |
| 208  | respaldo.estado  | ENUM('Correcto','Error'). Resultado de la ejecución.  |
| 209  | respaldo.id_usuario  | INT, FK → usuario.id_usuario, NULL. Quien lo ejecutó; NULL si fue automático.  |
| 210  | sugerencia_ia.id_sugerencia_ia  | INT AUTO_INCREMENT, PK. Identificador de la sugerencia (tabla propuesta para DS-02).  |
| 211  | sugerencia_ia.id_sucursal  | INT, FK → sucursal.id_sucursal. Sucursal analizada (RN26).  |
| 212  | sugerencia_ia.id_producto  | INT, FK → producto.id_producto. Producto con bajo stock (RN21).  |
| 213  | sugerencia_ia.existencia_actual  | DECIMAL(10,2). Existencia que vio la IA; dato en que se basa la sugerencia (RNF19).  |
| 214  | sugerencia_ia.minimo  | DECIMAL(10,2). Mínimo considerado (RNF19).  |
| 215  | sugerencia_ia.ventas_periodo  | DECIMAL(10,2). Ventas del periodo analizado (RNF19).  |
| 216  | sugerencia_ia.cantidad_sugerida  | DECIMAL(10,2). Cantidad a pedir sugerida por la IA.  |
| 217  | sugerencia_ia.estado  | ENUM('Pendiente','Confirmada','Rechazada'). La IA no crea pedidos sin confirmación del administrador (RN22).  |
| 218  | sugerencia_ia.id_usuario_confirma  | INT, FK → usuario.id_usuario, NULL. Administrador que confirmó o rechazó.  |
| 219  | sugerencia_ia.id_orden_compra  | INT, FK → orden_compra.id_orden_compra, NULL. Orden generada tras la confirmación.  |
| 220  | sugerencia_ia.fecha_hora  | DATETIME, default CURRENT_TIMESTAMP. Momento de la sugerencia.  |
