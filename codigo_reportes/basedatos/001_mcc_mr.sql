-- Abarrotec MCC (módulo de corte de caja) + MR (módulo de reportes)
-- MySQL 8.0.46. Variables con los nombres del documento de requisitos.
CREATE DATABASE IF NOT EXISTS abarrotec CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE abarrotec;

CREATE TABLE IF NOT EXISTS usuario (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  nombre_usuario VARCHAR(50) NOT NULL UNIQUE,
  contrasena_hash VARCHAR(255) NOT NULL,
  rol ENUM('ADMINISTRADOR','EMPLEADO_CONFIANZA','EMPLEADO') NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS caja (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL,
  activa TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cliente (
  id INT AUTO_INCREMENT PRIMARY KEY,
  folio INT NOT NULL UNIQUE,
  nombre VARCHAR(150) NOT NULL,
  telefono VARCHAR(20) NULL,
  correo VARCHAR(150) NULL,
  limite_credito DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  activo TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS departamento (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS configuracion_corte (
  id TINYINT PRIMARY KEY,
  modo_cierre ENUM('CON_AJUSTE','SIN_AJUSTE') NOT NULL DEFAULT 'CON_AJUSTE',
  tolerancia_diferencia DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  modo_limite_efectivo ENUM('DESACTIVADO','SOLO_AVISAR','BLOQUEAR') NOT NULL DEFAULT 'DESACTIVADO',
  monto_limite_efectivo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  mensaje_limite_efectivo VARCHAR(255) NOT NULL
    DEFAULT 'Monto de efectivo en caja excedido. Retiro necesario',
  actualizado_por INT NULL,
  fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT ck_config_singleton CHECK (id = 1),
  CONSTRAINT ck_config_montos CHECK (tolerancia_diferencia >= 0 AND monto_limite_efectivo >= 0),
  CONSTRAINT fk_config_usuario FOREIGN KEY (actualizado_por) REFERENCES usuario(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS turno (
  id INT AUTO_INCREMENT PRIMARY KEY,
  caja_id INT NOT NULL,
  empleado_id INT NOT NULL,
  fecha_inicio DATETIME NOT NULL,
  fecha_fin DATETIME NULL,
  fondo_inicial DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  estado ENUM('ABIERTO','CERRADO') NOT NULL DEFAULT 'ABIERTO',
  -- RN18 garantizada en base de datos, no solo en pantalla.
  caja_abierta INT GENERATED ALWAYS AS (IF(estado = 'ABIERTO', caja_id, NULL)) STORED,
  empleado_abierto INT GENERATED ALWAYS AS (IF(estado = 'ABIERTO', empleado_id, NULL)) STORED,
  UNIQUE KEY uq_turno_abierto_caja (caja_abierta),
  UNIQUE KEY uq_turno_abierto_empleado (empleado_abierto),
  CONSTRAINT ck_fondo_inicial CHECK (fondo_inicial >= 0),
  CONSTRAINT fk_turno_caja FOREIGN KEY (caja_id) REFERENCES caja(id),
  CONSTRAINT fk_turno_empleado FOREIGN KEY (empleado_id) REFERENCES usuario(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recibo_venta (
  id INT AUTO_INCREMENT PRIMARY KEY,
  turno_id INT NOT NULL,
  caja_id INT NOT NULL,
  empleado_id INT NOT NULL,
  cliente_id INT NULL,
  estado ENUM('ABIERTO','PENDIENTE_PAGO','PAGO_COMPLETADO','RECHAZADO','CANCELADO') NOT NULL,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_hora_pago DATETIME NULL,
  total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  motivo_cancelacion VARCHAR(255) NULL,
  KEY idx_recibo_reporte (estado, fecha_hora_pago, caja_id),
  KEY idx_recibo_turno_estado (turno_id, estado),
  KEY idx_recibo_cliente (cliente_id, estado, fecha_hora_pago),
  CONSTRAINT fk_recibo_turno FOREIGN KEY (turno_id) REFERENCES turno(id),
  CONSTRAINT fk_recibo_caja FOREIGN KEY (caja_id) REFERENCES caja(id),
  CONSTRAINT fk_recibo_empleado FOREIGN KEY (empleado_id) REFERENCES usuario(id),
  CONSTRAINT fk_recibo_cliente FOREIGN KEY (cliente_id) REFERENCES cliente(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detalle_recibo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recibo_id INT NOT NULL,
  producto_id INT NULL,
  departamento_id INT NOT NULL,
  descripcion VARCHAR(200) NOT NULL,
  cantidad DECIMAL(12,3) NOT NULL,
  precio_costo DECIMAL(12,2) NOT NULL,
  precio_publico DECIMAL(12,2) NOT NULL,
  tasa_iva DECIMAL(5,2) NOT NULL,
  KEY idx_detalle_recibo (recibo_id),
  CONSTRAINT ck_detalle_iva CHECK (tasa_iva IN (0.00, 16.00)),
  CONSTRAINT fk_detalle_recibo FOREIGN KEY (recibo_id) REFERENCES recibo_venta(id),
  CONSTRAINT fk_detalle_departamento FOREIGN KEY (departamento_id) REFERENCES departamento(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pago_recibo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recibo_id INT NOT NULL,
  forma_pago ENUM('EFECTIVO','TARJETA_CREDITO','TARJETA_DEBITO','CREDITO',
                  'VALES_DESPENSA','TRANSFERENCIA','CHEQUE') NOT NULL,
  monto DECIMAL(12,2) NOT NULL,
  numero_aprobacion VARCHAR(50) NULL,
  KEY idx_pago_recibo (recibo_id, forma_pago),
  CONSTRAINT ck_pago_monto CHECK (monto > 0),
  CONSTRAINT ck_pago_aprobacion CHECK (
    forma_pago NOT IN ('TARJETA_CREDITO','TARJETA_DEBITO')
    OR numero_aprobacion IS NOT NULL),
  CONSTRAINT fk_pago_recibo FOREIGN KEY (recibo_id) REFERENCES recibo_venta(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movimiento_efectivo (
  id INT AUTO_INCREMENT PRIMARY KEY,
  turno_id INT NOT NULL,
  usuario_id INT NOT NULL,
  tipo ENUM('ENTRADA','SALIDA') NOT NULL,
  origen ENUM('MANUAL','AJUSTE_SOBRANTE','AJUSTE_FALTANTE','RETIRO_LIMITE') NOT NULL DEFAULT 'MANUAL',
  monto DECIMAL(12,2) NOT NULL,
  motivo VARCHAR(255) NOT NULL,
  fecha_hora DATETIME NOT NULL,
  KEY idx_movimiento_turno (turno_id, tipo),
  CONSTRAINT ck_movimiento_monto CHECK (monto > 0),
  CONSTRAINT fk_movimiento_turno FOREIGN KEY (turno_id) REFERENCES turno(id),
  CONSTRAINT fk_movimiento_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS abono_credito (
  id INT AUTO_INCREMENT PRIMARY KEY,
  turno_id INT NOT NULL,
  cliente_id INT NOT NULL,
  forma_pago ENUM('EFECTIVO','TARJETA_CREDITO','TARJETA_DEBITO','TRANSFERENCIA','CHEQUE') NOT NULL,
  monto DECIMAL(12,2) NOT NULL,
  fecha_hora DATETIME NOT NULL,
  KEY idx_abono_turno (turno_id, forma_pago),
  CONSTRAINT ck_abono_monto CHECK (monto > 0),
  CONSTRAINT fk_abono_turno FOREIGN KEY (turno_id) REFERENCES turno(id),
  CONSTRAINT fk_abono_cliente FOREIGN KEY (cliente_id) REFERENCES cliente(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS devolucion_venta (
  id INT AUTO_INCREMENT PRIMARY KEY,
  recibo_id INT NOT NULL,
  turno_id INT NOT NULL,
  forma_pago ENUM('EFECTIVO','TARJETA_CREDITO','TARJETA_DEBITO','CREDITO',
                  'VALES_DESPENSA','TRANSFERENCIA','CHEQUE') NOT NULL,
  monto DECIMAL(12,2) NOT NULL,
  costo_devuelto DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  motivo VARCHAR(255) NOT NULL,
  fecha_hora DATETIME NOT NULL,
  KEY idx_devolucion_fecha (fecha_hora),
  KEY idx_devolucion_turno (turno_id, forma_pago),
  CONSTRAINT ck_devolucion_monto CHECK (monto > 0),
  CONSTRAINT fk_devolucion_recibo FOREIGN KEY (recibo_id) REFERENCES recibo_venta(id),
  CONSTRAINT fk_devolucion_turno FOREIGN KEY (turno_id) REFERENCES turno(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS corte_caja (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo_corte ENUM('CAJA','DIA') NOT NULL,
  turno_id INT NULL UNIQUE,
  caja_id INT NOT NULL,
  empleado_id INT NOT NULL,
  fecha_inicio DATETIME NOT NULL,
  fecha_fin DATETIME NOT NULL,
  fondo_inicial DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ventas_totales DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ganancia DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  ventas_efectivo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  abonos_efectivo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  entradas DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  salidas DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  devoluciones_efectivo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  devoluciones_ventas DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  efectivo_esperado DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  efectivo_contado DECIMAL(12,2) NULL,
  diferencia DECIMAL(12,2) NULL,
  diferencia_tarjeta DECIMAL(12,2) NULL,
  tipo_ajuste ENUM('FALTANTE','SOBRANTE','NINGUNO') NOT NULL DEFAULT 'NINGUNO',
  saldo_favor_inventario DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  alerta_merma_inventario TINYINT(1) NOT NULL DEFAULT 0,
  ingresos_contado DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  impuestos DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  pagos_creditos DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  autorizado_por INT NULL,
  motivo_autorizacion VARCHAR(255) NULL,
  idempotency_key VARCHAR(200) NULL UNIQUE,
  fecha_creacion DATETIME NOT NULL,
  KEY idx_corte_historial (fecha_creacion, caja_id, empleado_id),
  CONSTRAINT fk_corte_turno FOREIGN KEY (turno_id) REFERENCES turno(id),
  CONSTRAINT fk_corte_caja FOREIGN KEY (caja_id) REFERENCES caja(id),
  CONSTRAINT fk_corte_empleado FOREIGN KEY (empleado_id) REFERENCES usuario(id),
  CONSTRAINT fk_corte_autoriza FOREIGN KEY (autorizado_por) REFERENCES usuario(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bitacora (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NULL,
  turno_id INT NULL,
  corte_id INT NULL,
  evento VARCHAR(60) NOT NULL,
  detalle TEXT NULL,
  fecha_hora DATETIME NOT NULL,
  KEY idx_bitacora_evento (evento, fecha_hora),
  CONSTRAINT fk_bitacora_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id),
  CONSTRAINT fk_bitacora_turno FOREIGN KEY (turno_id) REFERENCES turno(id),
  CONSTRAINT fk_bitacora_corte FOREIGN KEY (corte_id) REFERENCES corte_caja(id)
) ENGINE=InnoDB;

INSERT IGNORE INTO configuracion_corte (id) VALUES (1);
