import mysql from "mysql2/promise";
import { comprobarVersion } from "./clientes.js";
import { readFileSync } from "node:fs";

// MySQL 8.0.46. Conservar DECIMAL como texto para evitar pérdida de centavos.
export function mysqlRepo(env) {
  if (!env.DB_USER || !env.DB_PASSWORD)
    throw new Error("Configura .env o usa npm run demo");
  const db = mysql.createPool({
    host: env.DB_HOST || "127.0.0.1",
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME || "abarrotec",
    dateStrings: true,
    // Anclar la conexión a la autoridad del servidor configurado.
    ssl: env.DB_CA
      ? { ca: readFileSync(env.DB_CA, "utf8"), rejectUnauthorized: true }
      : undefined,
  });
  const filas = async (sql, args = []) => (await db.execute(sql, args))[0];
  const cliente =
    "SELECT id_cliente,folio,nombres,apellidos,telefono,correo_electronico,domicilio1,domicilio2,colonia,municipio,estado_geografico,codigo_postal,notas FROM cliente WHERE activo=1";
  return {
    modo: "mysql",
    // CU11. La identidad solo se utiliza para comparar ambos extremos de la red.
    async identidad() {
      return (
        await filas("SELECT CONCAT(@@server_uuid, '/', DATABASE()) origen")
      )[0].origen;
    },
    inventarioCajas: () =>
      filas(
        "SELECT id_caja,nombre_caja,id_configuracion,activa FROM caja JOIN configuracion_caja USING(id_caja) ORDER BY id_caja",
      ),
    async registrarCaja(nombre, idConfiguracion) {
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        // Serializar las altas por configuración sin requerir migraciones de v5.
        const [config] = await conn.execute(
          "SELECT id_configuracion FROM configuracion WHERE id_configuracion=? FOR UPDATE",
          [idConfiguracion],
        );
        if (!config.length) {
          await conn.rollback();
          return null;
        }
        const [duplicados] = await conn.execute(
          "SELECT id_caja FROM caja JOIN configuracion_caja USING(id_caja) WHERE id_configuracion=? AND nombre_caja=?",
          [idConfiguracion, nombre],
        );
        if (duplicados.length) {
          await conn.rollback();
          return false;
        }
        const [r] = await conn.execute(
          "INSERT INTO caja(nombre_caja) VALUES(?)",
          [nombre],
        );
        await conn.execute(
          "INSERT INTO configuracion_caja(id_caja,id_configuracion) VALUES(?,?)",
          [r.insertId, idConfiguracion],
        );
        await conn.commit();
        return r.insertId;
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    },
    async activarCaja(id, activa) {
      // No eliminar relaciones ni cerrar cortes implícitamente.
      const [r] = await db.execute(
        `UPDATE caja SET activa=? WHERE id_caja=?
        AND (?=1 OR NOT EXISTS(SELECT 1 FROM corte_caja WHERE id_caja=? AND estado='ABIERTO'))`,
        [activa, id, activa, id],
      );
      return r.affectedRows > 0;
    },
    cajas: () =>
      filas(
        "SELECT id_caja,nombre_caja,id_configuracion FROM caja JOIN configuracion_caja USING(id_caja) WHERE activa=1 ORDER BY id_caja",
      ),
    // Un corte abierto por caja. Cada agregado se calcula por separado para
    // impedir que varias formas de pago multipliquen los movimientos.
    async caja(id) {
      const [fila] = await filas(
        `SELECT c.id_caja,g.id_configuracion,g.tipo_redondeo,g.redondeo_centavos,
        COALESCE(p.limite_efectivo_accion,'desactivado') accion,
        p.limite_efectivo_monto monto,COALESCE(p.limite_efectivo_mensaje,'') mensaje,
        (SELECT CASE WHEN COUNT(*)=1 THEN MAX(k.fondo_inicial
          + COALESCE((SELECT SUM(IF(m.tipo='ENTRADA',m.monto,-m.monto)) FROM movimiento_efectivo m WHERE m.id_corte_caja=k.id_corte_caja),0)
          + COALESCE((SELECT SUM(pv.monto) FROM venta v JOIN pago_venta pv USING(id_venta) JOIN forma_pago fp USING(id_forma_pago)
            WHERE v.id_corte_caja=k.id_corte_caja AND v.estado='PAGO_COMPLETADO' AND pv.estado='APROBADO' AND fp.nombre='EFECTIVO'),0)
          + COALESCE((SELECT SUM(a.monto) FROM abono a JOIN forma_pago fp USING(id_forma_pago)
            WHERE a.id_caja=k.id_caja AND a.fecha_abono>=k.fecha_apertura AND fp.nombre='EFECTIVO'),0))
          END FROM corte_caja k WHERE k.id_caja=c.id_caja AND k.estado='ABIERTO' AND k.fecha_cierre IS NULL) saldo
        FROM caja c JOIN configuracion_caja cc USING(id_caja)
        JOIN configuracion g USING(id_configuracion) JOIN config_corte p USING(id_configuracion)
        WHERE c.activa=1 AND c.id_caja=?`,
        [id],
      );
      return fila;
    },
    // Una sola sentencia actualiza las dos tablas sin tocar importes previos.
    async guardarCaja(id, p) {
      const [r] = await db.execute(
        `UPDATE configuracion g JOIN config_corte c USING(id_configuracion)
        SET g.redondeo_centavos=?, g.tipo_redondeo=?, c.limite_efectivo_accion=?,
        c.limite_efectivo_monto=?, c.limite_efectivo_mensaje=? WHERE g.id_configuracion=?`,
        [
          p.redondeo_centavos,
          p.tipo_redondeo,
          p.accion,
          p.monto,
          p.mensaje,
          id,
        ],
      );
      if (!r.affectedRows) throw Error("Configuración no disponible");
    },
    // CU21/22. Consultar ventas sin reservar folios ni alterar el esquema compartido.
    async elegibles(folios, periodo) {
      // Cargar conceptos en la misma consulta que valida los tickets al emitir.
      // La vista previa solo necesita una fila por ticket.
      const filtros = [],
        args = [];
      if (folios) {
        filtros.push("v.folio IN (" + folios.map(() => "?").join(",") + ")");
        args.push(...folios);
      }
      if (periodo) {
        filtros.push("v.fecha_hora_pago >= ? AND v.fecha_hora_pago < ?");
        args.push(periodo.desde, periodo.hasta);
      }
      const rows = await filas(
        `SELECT v.folio,v.id_cliente,v.total,v.fecha_hora_pago
        ${folios ? ", d.id_producto,p.descripcion,d.cantidad,d.precio_unitario,d.tasa_iva,d.importe" : ""}
        FROM venta v
        ${folios ? "LEFT JOIN detalle_venta d ON d.id_venta=v.id_venta LEFT JOIN producto p ON p.id_producto=d.id_producto" : ""}
        WHERE ${filtros.join(" AND ")} AND v.estado='PAGO_COMPLETADO'
        AND NOT EXISTS (SELECT 1 FROM factura f WHERE f.id_venta=v.id_venta AND f.estado<>'cancelada')
        AND NOT EXISTS (SELECT 1 FROM factura_venta_global g JOIN factura f USING(id_factura)
          WHERE g.id_venta=v.id_venta AND f.estado<>'cancelada')
        ORDER BY v.fecha_hora_pago,v.folio ${folios ? ",d.id_detalle_venta" : ""}`,
        args,
      );
      if (!folios) return rows;
      const tickets = new Map();
      for (const {
        folio,
        total,
        id_cliente,
        fecha_hora_pago,
        ...linea
      } of rows) {
        if (!tickets.has(folio))
          tickets.set(folio, {
            folio,
            total,
            id_cliente,
            fecha_hora_pago,
            conceptos: [],
          });
        if (linea.id_producto)
          tickets.get(folio).conceptos.push({ folio, ...linea });
      }
      return [...tickets.values()];
    },
    cerrar: () => db.end(),
    // El historial solo incluye tickets cobrados, aunque todavía no tengan factura.
    async compras(id, incluirRetirados = false) {
      if (
        !(
          await filas(
            "SELECT 1 FROM cliente WHERE (activo=1 OR ?=1) AND id_cliente=?",
            [incluirRetirados, id],
          )
        ).length
      )
        return null;
      return filas(
        "SELECT folio,fecha_hora_pago,total FROM venta WHERE id_cliente=? AND estado='PAGO_COMPLETADO' ORDER BY fecha_hora_pago DESC,folio DESC",
        [id],
      );
    },
    async fiscal(id) {
      const [f] = await filas(
        "SELECT f.rfc,f.razon_social,f.regimen_fiscal,f.uso_cfdi,f.codigo_postal_fiscal FROM cliente c LEFT JOIN cliente_facturacion f USING(id_cliente) WHERE c.id_cliente=? AND c.activo=1",
        [id],
      );
      return f && !f.rfc ? {} : f;
    },
    async guardarFiscal(id, d) {
      // La clave única de cliente_facturacion conserva el vínculo con facturas anteriores.
      const [r] = await db.query(
        "INSERT INTO cliente_facturacion (id_cliente,rfc,razon_social,regimen_fiscal,uso_cfdi,codigo_postal_fiscal) SELECT id_cliente,?,?,?,?,? FROM cliente WHERE id_cliente=? AND activo=1 ON DUPLICATE KEY UPDATE ?",
        [
          d.rfc,
          d.razon_social,
          d.regimen_fiscal,
          d.uso_cfdi,
          d.codigo_postal_fiscal,
          id,
          d,
        ],
      );
      return r.affectedRows;
    },
    async ticket(id) {
      return (
        await filas(
          "SELECT nombre_negocio_ticket,direccion_ticket,telefono_ticket,rfc_ticket,mensaje_final,logo_ruta,lineas_arriba,lineas_abajo,incluir_precio_unitario,descripcion_completa,imprimir_datos_cliente FROM config_ticket WHERE id_configuracion=?",
          [id],
        )
      )[0];
    },
    async guardarTicket(id, d) {
      const [r] = await db.query(
        "UPDATE config_ticket SET ? WHERE id_configuracion=?",
        [d, id],
      );
      return r.affectedRows;
    },
    clientes: () => filas(cliente + " ORDER BY nombres,apellidos"),
    retirados: () =>
      filas(
        "SELECT id_cliente,folio,nombres,apellidos FROM cliente WHERE activo=0 ORDER BY nombres,apellidos",
      ),
    // CU4. Verificar el saldo dentro de la escritura evita una carrera con los abonos.
    async baja(id) {
      const [r] = await db.execute(
        "UPDATE cliente SET activo=0 WHERE id_cliente=? AND activo=1 AND saldo_actual=0",
        [id],
      );
      return r.affectedRows;
    },
    async credito(id) {
      return (
        await filas(
          "SELECT tiene_credito_autorizado,limite_credito,saldo_actual,fecha_ultimo_pago FROM cliente WHERE activo=1 AND id_cliente=?",
          [id],
        )
      )[0];
    },
    async cambiarCredito(id, activo, limite) {
      const [r] = await db.execute(
        "UPDATE cliente SET tiene_credito_autorizado=?,limite_credito=? WHERE activo=1 AND id_cliente=? AND (?=0 OR saldo_actual<=?)",
        [activo, limite, id, activo, limite],
      );
      return r.affectedRows;
    },
    // Consultar también tickets anteriores a la baja. No exponer costos internos.
    async detalleCompra(id, folio) {
      const rows = await filas(
        `SELECT v.fecha_hora_pago,v.total,d.id_producto,p.descripcion,
      d.cantidad,d.precio_unitario,d.tasa_iva,d.importe FROM venta v
      LEFT JOIN detalle_venta d ON d.id_venta=v.id_venta
      LEFT JOIN producto p ON p.id_producto=d.id_producto
      WHERE v.id_cliente=? AND v.folio=? AND v.estado='PAGO_COMPLETADO'
      ORDER BY d.id_detalle_venta`,
        [id, folio],
      );
      if (!rows.length) return null;
      const { fecha_hora_pago, total } = rows[0];
      return {
        folio,
        fecha_hora_pago,
        total,
        conceptos: rows
          .filter((r) => r.id_producto)
          .map(
            ({
              descripcion,
              cantidad,
              precio_unitario,
              tasa_iva,
              importe,
            }) => ({
              descripcion,
              cantidad,
              precio_unitario,
              tasa_iva,
              importe,
            }),
          ),
      };
    },
    async guardar(id, datos, version) {
      // SET ? recibe exclusivamente las columnas permitidas por la API.
      if (id) {
        // Bloquear solo durante la comprobación y escritura, nunca mientras
        // se edita la ficha en el navegador.
        const conn = await db.getConnection();
        try {
          await conn.beginTransaction();
          const sql = cliente + " AND id_cliente=?";
          const [[actual]] = await conn.execute(sql + " FOR UPDATE", [id]);
          if (!actual) {
            await conn.rollback();
            return null;
          }
          comprobarVersion(actual, version);
          await conn.query("UPDATE cliente SET ? WHERE id_cliente=?", [
            datos,
            id,
          ]);
          const [[guardado]] = await conn.execute(sql, [id]);
          await conn.commit();
          return guardado;
        } catch (e) {
          await conn.rollback();
          throw e;
        } finally {
          conn.release();
        }
      } else {
        const [result] = await db.query("INSERT INTO cliente SET ?", datos);
        id = result.insertId;
      }
      return (await filas(cliente + " AND id_cliente=?", [id]))[0];
    },
    async config(id) {
      const [c] = await filas(
        "SELECT nombre_negocio,iva_tasa_default,precios_incluyen_iva FROM configuracion WHERE id_configuracion=?",
        [id],
      );
      if (!c) return null;
      const pagos = await filas(
        "SELECT id_forma_pago,nombre,habilitada FROM forma_pago WHERE id_configuracion=? ORDER BY id_forma_pago",
        [id],
      );
      return {
        ...c,
        precios_incluyen_iva: Boolean(c.precios_incluyen_iva),
        pagos: pagos.map((p) => ({ ...p, habilitada: Boolean(p.habilitada) })),
      };
    },
    // Impuestos y pagos se confirman juntos o se revierte el formulario completo.
    async actualizar(id, iva, incluye, pagos) {
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(
          "UPDATE configuracion SET iva_tasa_default=?,precios_incluyen_iva=? WHERE id_configuracion=?",
          [iva, incluye, id],
        );
        for (const p of pagos) {
          const [r] = await conn.execute(
            "UPDATE forma_pago SET habilitada=? WHERE id_configuracion=? AND id_forma_pago=?",
            [p.habilitada, id, p.id_forma_pago],
          );
          if (!r.affectedRows) throw new Error("Forma de pago no disponible");
        }
        await conn.commit();
      } catch (e) {
        await conn.rollback();
        throw e;
      } finally {
        conn.release();
      }
    },
    // El intervalo semiabierto incluye el último día completo y permite usar el índice.
    facturas(periodo, tipo) {
      const inicio = periodo + "-01";
      return filas(
        `SELECT f.id_factura,f.fecha_emision,f.serie,f.folio,CONCAT_WS(' ',c.nombres,c.apellidos) cliente,
 f.subtotal,f.impuestos,f.total,f.estado,f.uuid,v.folio folio_venta FROM factura f
 JOIN cliente c ON c.id_cliente=f.id_cliente LEFT JOIN venta v ON v.id_venta=f.id_venta
 WHERE f.tipo=? AND f.fecha_emision>=? AND f.fecha_emision<DATE_ADD(?,INTERVAL 1 MONTH)
 ORDER BY f.fecha_emision DESC,f.id_factura DESC`,
        [tipo, inicio, inicio],
      );
    },
  };
}
