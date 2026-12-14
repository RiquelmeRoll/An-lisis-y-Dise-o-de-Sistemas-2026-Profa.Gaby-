import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as esperar } from "node:timers/promises";
import mysql from "mysql2/promise";
import { mysqlRepo } from "../server/mysql.js";
import { crearApi } from "../server/api.js";

// Prueba optativa en Windows. Genera su propio directorio y nunca usa .env.
const bin = process.env.MYSQL_TEST_BIN;
test(
  "MySQL 8.0.46 · esquema v5 y persistencia de los tres módulos",
  { skip: !bin },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "abarrotec-test-"));
    const exe = join(bin, "mysqld.exe");
    const args = ["--no-defaults", "--datadir=" + join(dir, "data")];
    const password = randomUUID();
    const port = 33746;
    const ca = join(dir, "data", "ca.pem");
    const init = join(dir, "init.sql");
    writeFileSync(
      init,
      "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + password + "';",
    );
    execFileSync(exe, [...args, "--initialize-insecure"]);
    const proceso = spawn(
      exe,
      [
        ...args,
        "--no-monitor",
        "--console",
        "--mysqlx=OFF",
        "--bind-address=127.0.0.1",
        "--port=" + port,
        "--init-file=" + init.replaceAll("\\", "/"),
      ],
      { windowsHide: true },
    );
    proceso.stderr.on("data", (chunk) => {
      for (const tag of chunk
        .toString()
        .match(/\[ERROR\] \[MY-\d+\]|ready for connections/g) ?? [])
        console.log(tag);
    });
    const salida = once(proceso, "exit");
    let db, repo, server;
    t.after(async () => {
      server?.close();
      await repo?.cerrar();
      if (db) {
        await db.query("SHUTDOWN").catch(() => {});
        await db.end();
      }
      if (proceso.exitCode === null)
        await Promise.race([
          salida,
          esperar(5000, undefined, { ref: false }).then(() => proceso.kill()),
        ]);
      await salida;
      rmSync(dir, { recursive: true, maxRetries: 4 });
    });
    // El primer arranque en Windows puede tardar más de veinte segundos.
    const plazo = Date.now() + 60000;
    while (Date.now() < plazo && !db) {
      if (proceso.exitCode !== null) throw Error("No inició MySQL temporal");
      try {
        db = await mysql.createConnection({
          host: "127.0.0.1",
          user: "root",
          port,
          password,
          ssl: { ca: readFileSync(ca, "utf8"), rejectUnauthorized: true },
        });
      } catch (e) {
        if (!["ECONNREFUSED", "ENOENT"].includes(e.code)) throw e;
        await esperar(250);
      }
    }
    assert.ok(db, "Conexión temporal");
    const [[info]] = await db.query("SELECT VERSION() version, @@datadir ruta");
    assert.equal(info.version, "8.0.46");
    assert.ok(info.ruta.startsWith(dir));
    const sql = readFileSync(
      "recursosDelProyecto/abarrotec_v5.sql",
      "utf8",
    ).replace(/^\s*DROP DATABASE IF EXISTS abarrotec;\s*/i, "");
    assert.ok(sql.startsWith("CREATE DATABASE abarrotec "));
    // El cliente oficial entiende los DELIMITER de los procedimientos.
    execFileSync(
      join(bin, "mysql.exe"),
      [
        "--no-defaults",
        "--protocol=TCP",
        "--host=127.0.0.1",
        "--port=" + port,
        "--user=root",
        "--default-character-set=utf8mb4",
      ],
      { input: sql, env: { ...process.env, MYSQL_PWD: password } },
    );
    await db.query("USE abarrotec");
    repo = mysqlRepo({
      DB_USER: "root",
      DB_PASSWORD: password,
      DB_PORT: port,
      DB_CA: ca,
    });
    // Solo esta instancia aislada simula la autorización del módulo externo.
    server = crearApi(repo, () => true).listen(0, "127.0.0.1");
    await once(server, "listening");
    async function api(path, body, method = "PUT") {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/v1/" + path,
        {
          method: body ? method : "GET",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      assert.ok(r.ok, path + " HTTP " + r.status);
      return (await r.json()).data;
    }
    const c = await api(
      "clientes",
      {
        nombres: "Luz",
        apellidos: "Prueba",
        domicilio1: "Calle 1",
        telefono: "5511111111",
        correo_electronico: "prueba@example.org",
      },
      "POST",
    );
    await api("clientes/1", { ...c, nombres: "Ana" });
    assert.equal((await api("clientes"))[0].nombres, "Ana");
    // Dos cajeros escriben desde una copia idéntica. Solo uno puede confirmar.
    const [base] = await api("clientes");
    const intentos = await Promise.all(
      ["uno", "dos"].map((notas) =>
        fetch(
          "http://127.0.0.1:" + server.address().port + "/api/v1/clientes/1",
          {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...base, notas }),
          },
        ),
      ),
    );
    assert.deepEqual(intentos.map((r) => r.status).sort(), [200, 409]);
    const conflicto = await intentos.find((r) => r.status === 409).json();
    assert.deepEqual(conflicto.error.actual, (await api("clientes"))[0]);
    const f = {
      rfc: "XAXX010101000",
      razon_social: "Prueba",
      regimen_fiscal: "616",
      uso_cfdi: "S01",
      codigo_postal_fiscal: "01000",
    };
    await api("clientes/1/fiscal", f);
    f.razon_social = "Actualizado";
    await api("clientes/1/fiscal", f);
    assert.deepEqual(await api("clientes/1/fiscal"), f);
    await api("configuracion/1/ticket", {
      nombre_negocio_ticket: "Tienda",
      rfc_ticket: "XAXX010101000",
      lineas_arriba: 2,
      descripcion_completa: true,
      incluir_precio_unitario: false,
      mensaje_final: "¡Gracias!",
    });
    assert.equal(
      (await api("configuracion/1/ticket")).mensaje_final,
      "¡Gracias!",
    );
    const diseno = await api("configuracion/1/ticket");
    assert.equal(diseno.lineas_arriba, 2);
    assert.equal(diseno.descripcion_completa, true);
    assert.equal(diseno.incluir_precio_unitario, false);
    const cfg = await api("configuracion/1");
    cfg.pagos[0].habilitada = false;
    await api("configuracion/1", { ...cfg, iva_tasa_default: "8.00" });
    await assert.rejects(
      repo.actualizar(1, "9.00", false, [
        { id_forma_pago: 999, habilitada: true },
      ]),
    );
    const actual = await api("configuracion/1");
    assert.equal(actual.iva_tasa_default, "8.00");
    assert.equal(actual.pagos[0].habilitada, false);
    await db.query(
      "INSERT INTO venta(folio,id_usuario,id_cliente,estado,fecha_hora_pago,total) VALUES (11,1,1,'PAGO_COMPLETADO',NOW(),116),(12,1,1,'ABIERTA',NULL,0)",
    );
    assert.deepEqual(
      (await api("clientes/1/compras")).map((v) => v.folio),
      [11],
    );
    await db.query(
      "INSERT INTO factura(id_configuracion,folio,id_cliente,id_venta,fecha_emision,rfc_emisor,rfc_receptor,uso_cfdi,forma_pago,metodo_pago,subtotal,impuestos,total) VALUES (1,1,1,1,'2026-11-30 23:59:59','XAXX010101000','XAXX010101000','S01','01','PUE',100,16,116)",
    );
    const ruta = "facturacion/facturas?tipo=por_venta&periodo=";
    assert.equal((await api(ruta + "2026-11"))[0].folio_venta, 11);
    assert.equal((await api(ruta + "2026-12")).length, 0);
    // Una práctica no debe bloquear tickets ni consumir series del resto del POS.
    await db.query(
      "INSERT INTO venta(folio,id_usuario,id_cliente,estado,fecha_hora_pago,total) VALUES (13,1,1,'PAGO_COMPLETADO','2026-11-30 23:59:59',40.05)",
    );
    await db.query(
      "INSERT INTO producto(codigo_barras,descripcion,precio_costo,precio_venta) VALUES ('TEST','Arroz',10,20)",
    );
    await db.query(
      "INSERT INTO detalle_venta(id_venta,id_producto,cantidad,precio_unitario,importe) SELECT id_venta,1,1,20,20 FROM venta WHERE folio=13",
    );
    await db.query(
      "INSERT INTO detalle_venta(id_venta,id_producto,cantidad,precio_unitario,importe) SELECT id_venta,1,1,20.05,20.05 FROM venta WHERE folio=13",
    );
    const tickets =
      "facturacion/simulaciones/tickets?frecuencia=mensual&fecha=";
    assert.deepEqual(
      (await api(tickets + "2026-11-01")).tickets.map((t) => t.folio),
      [13],
    );
    assert.equal((await api(tickets + "2026-12-01")).tickets.length, 0);
    const estado = async () =>
      (
        await db.query(
          "SELECT folio_actual,(SELECT COUNT(*) FROM factura) cantidad FROM config_facturacion WHERE id_configuracion=1",
        )
      )[0];
    const antes = await estado();
    assert.deepEqual(
      (await repo.elegibles([11, 12, 13])).map((v) => v.folio),
      [13],
    );
    const s = await api(
      "facturacion/simulaciones",
      { tipo: "por_venta", id_cliente: 1, folios: [13] },
      "POST",
    );
    assert.equal(s.total, "40.05");
    assert.equal(s.conceptos.length, 2);
    assert.equal((await api(tickets + "2026-11-01")).tickets.length, 0);
    assert.deepEqual(await estado(), antes);
    // CU16: medir el corte real sin contar pagos rechazados ni duplicar ingresos.
    const caja = "configuracion/cajas/1";
    const red = "configuracion/red";
    const alta = await api(
      red + "/cajas",
      { nombre_caja: "Caja nueva", id_configuracion: 1 },
      "POST",
    );
    assert.equal((await api(red)).cajas.length, 2);
    await api(red + "/cajas/" + alta.id_caja, {
      activa: false,
      confirmado: true,
    });
    assert.equal((await api("configuracion/cajas")).length, 1);
    await api(red, { rol: "principal", id_caja: 1, confirmado: true });
    assert.equal((await api(red + "/estado/1")).operable, true);
    // El escenario anterior desactiva efectivo para probar el guardado del IVA.
    actual.pagos[0].habilitada = true;
    await api("configuracion/1", actual);
    assert.equal((await api(caja)).venta_permitida, null);
    await db.query(
      "INSERT INTO corte_caja(id_caja,id_usuario,fondo_inicial) VALUES(1,1,100)",
    );
    await db.query("UPDATE venta SET id_corte_caja=1,id_caja=1 WHERE folio=11");
    assert.equal(await repo.activarCaja(1, false), false);
    await db.query(
      "INSERT INTO pago_venta(id_venta,id_forma_pago,monto,estado) VALUES(1,1,50,'APROBADO'),(1,3,66,'APROBADO'),(1,1,116,'RECHAZADO')",
    );
    const regla = {
      accion: "bloquear",
      monto: "150.00",
      mensaje: "Retira efectivo",
      confirmado: true,
      redondeo: { direccion: "cliente", unidad: 50, medios: [1] },
    };
    const limite = await api(caja, regla);
    assert.equal(limite.saldo, "150.00");
    assert.equal(limite.venta_permitida, false);
    await db.query(
      "INSERT INTO movimiento_efectivo(id_corte_caja,id_usuario,tipo,monto,concepto) VALUES(1,1,'ENTRADA',10,'Prueba'),(1,1,'SALIDA',9,'Retiro parcial')",
    );
    assert.equal((await api(caja)).venta_permitida, false);
    await db.query(
      "INSERT INTO movimiento_efectivo(id_corte_caja,id_usuario,tipo,monto,concepto) VALUES(1,1,'SALIDA',1.01,'Retiro')",
    );
    const evaluacion = await api(
      caja + "/evaluar",
      { importe: "42.99", id_forma_pago: 1 },
      "POST",
    );
    assert.equal(evaluacion.saldo, "149.99");
    assert.equal(evaluacion.venta_permitida, true);
    assert.deepEqual(evaluacion.cobro, {
      original: "42.99",
      ajuste: "-0.49",
      total: "42.50",
    });
    assert.equal(
      (await db.query("SELECT total FROM venta WHERE folio=11"))[0][0].total,
      "116.00",
    );
    const credito = await api("clientes/1/credito", {
      tiene_credito_autorizado: true,
      limite_credito: "450.25",
    });
    assert.equal(credito.disponible, "450.25");
    assert.equal((await api("clientes/exportar")).cantidad, 1);
    const compras = await api("clientes/1/compras");
    await api("clientes/1/baja", { confirmado: true }, "POST");
    assert.deepEqual(await api("clientes"), []);
    assert.equal((await api("clientes/exportar")).cantidad, 0);
    assert.deepEqual(await api("clientes/1/compras"), compras);
    const detalle = await api("clientes/1/compras/13");
    assert.equal(detalle.conceptos.length, 2);
    assert.equal(detalle.conceptos[1].importe, "20.05");
    assert.equal(detalle.conceptos[0].costo_unitario, undefined);
    assert.equal(await repo.detalleCompra(1, 12), null);
    assert.equal(await repo.detalleCompra(2, 13), null);
    assert.equal((await api(ruta + "2026-11"))[0].folio_venta, 11);
    assert.equal((await api("clientes/retirados"))[0].id_cliente, 1);
  },
);
