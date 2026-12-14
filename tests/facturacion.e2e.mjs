import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { once } from "node:events";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { crearApi } from "../server/api.js";
import { demo } from "../server/demo.js";

// Verificación manualmente invocable tras compilar. Solo usa datos de demostración.
const api = crearApi(demo()).listen(0, "127.0.0.1");
await once(api, "listening");
let vista, browser;
try {
  vista = await preview({
    preview: {
      host: "127.0.0.1",
      port: 0,
      proxy: { "/api": "http://127.0.0.1:" + api.address().port },
    },
  });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(vista.resolvedUrls.local[0]);
  const boton = (name) => page.getByRole("button", { name });
  // Confirmar que la política se comparte, pero el bloqueo depende del saldo local.
  await boton("Configuración").click();
  await page.locator("select[name=accion]").selectOption("bloquear");
  await page.locator("input[name=monto]").fill("1500");
  await page.getByLabel("Activar redondeo").click();
  await page.getByText("Total a cobrar").waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await boton("Guardar reglas de caja").click();
  await page.getByText(/Ventas bloqueadas/).waitFor();
  await page.locator("select").first().selectOption("2");
  await page.getByText("Efectivo por debajo del límite.").waitFor();
  assert.equal(await page.locator("input[name=monto]").inputValue(), "1500.00");
  console.log("Chrome OK · configuración, confirmación y saldo por caja");
  await page.getByLabel("Nombre de la nueva caja").fill("Mostrador");
  await boton("Registrar caja").click();
  await page.getByText("Caja registrada.").waitFor();
  await page.getByLabel("Caja del equipo").selectOption("3");
  await page.getByLabel("Función del equipo").selectOption("adicional");
  assert.ok(await boton("Guardar conexión").isDisabled());
  await boton("Probar conexión").click();
  await page.getByText("Conexión y servicio de datos verificados.").waitFor();
  page.once("dialog", (dialog) => dialog.accept());
  await boton("Guardar conexión").click();
  await page.getByText("Conexión guardada para este equipo.").waitFor();
  console.log("Chrome OK · alta y conexión de caja adicional");
  await page
    .locator("input[name=nombre_negocio_ticket]")
    .fill("Tienda de prueba");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "logo.png",
      mimeType: "image/png",
      buffer: PNG.sync.write({
        width: 2,
        height: 1,
        data: Buffer.from([255, 0, 0, 255, 0, 0, 255, 255]),
      }),
    });
  await page.getByAltText("Logotipo del negocio").waitFor();
  await boton("58 mm").click();
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => {
    window.print = () => {
      const papel = document.querySelector(".ticket-impresion");
      window.soloTicket =
        papel?.style.width === "58mm" &&
        papel.innerText.includes("Tienda de prueba") &&
        getComputedStyle(document.querySelector("#root")).display === "none";
    };
  });
  // Pulsar antes de que el contenido de impresión sustituya a la interfaz.
  await boton("Imprimir prueba").click();
  await page.getByText(/Comprueba la salida/).waitFor();
  assert.equal(await page.evaluate(() => window.soloTicket), true);
  await page.emulateMedia({ media: "screen" });
  page.once("dialog", (d) => d.accept());
  await boton("Guardar diseño").click();
  await page.getByText("Diseño del ticket guardado.").waitFor();
  console.log(
    "Chrome OK · logo, vista previa, formato de impresión y guardado",
  );
  await boton("Facturación").click();
  await page.getByLabel("Cliente, folio, ticket o UUID").fill("Lucia");
  await boton(/^Buscar$/).click();
  await page.getByRole("cell", { name: "Lucía Vega" }).waitFor();
  const [excel] = await Promise.all([
    page.waitForEvent("download"),
    boton("Exportar a Excel").click(),
  ]);
  assert.ok(excel.suggestedFilename().endsWith(".xlsx"));
  await boton("Simulación").click();
  await page.locator("select").first().selectOption("global");
  await page.locator("select[name=frecuencia]").selectOption("mensual");
  for (const folio of [501, 502])
    await page.locator('input[value="' + folio + '"]').check();
  await boton(/Simular timbrado.*60.15/).click();
  await page.locator("summary").filter({ hasText: "501, 502" }).click();
  await page.getByText("Jabón & limón").waitFor();
  for (const ext of ["PDF", "XML"]) {
    const [descarga] = await Promise.all([
      page.waitForEvent("download"),
      boton("Descargar " + ext).click(),
    ]);
    assert.equal(await descarga.failure(), null);
    assert.ok(descarga.suggestedFilename().endsWith("." + ext.toLowerCase()));
  }
  await page.getByLabel("Correo del receptor").fill("prueba@example.org");
  page.once("dialog", (d) => d.accept());
  const [eml] = await Promise.all([
    page.waitForEvent("download"),
    boton("Preparar correo").click(),
  ]);
  assert.ok(eml.suggestedFilename().endsWith(".eml"));
  await page.locator("select[name=motivo]").selectOption("02");
  await boton("Simular cancelación").click();
  await page.locator("summary").filter({ hasText: "cancelada" }).waitFor();
  await page.locator('input[value="501"]').waitFor();
  console.log("Chrome OK · global, conceptos, PDF, XML y cancelación");
  await boton(/^Clientes$/).click();
  await boton(/Lucía Vega/).click();
  // Dos pestañas modifican el teléfono, pero solo la primera cambia el domicilio.
  const otra = await contexto.newPage();
  otra.setDefaultTimeout(6000);
  await otra.goto(vista.resolvedUrls.local[0]);
  await otra.getByRole("button", { name: /Lucía Vega/ }).click();
  await otra.locator("input[name=telefono]").fill("5512345678");
  await otra.locator("input[name=domicilio1]").fill("Calle nueva 2");
  await otra
    .locator("form")
    .filter({ has: otra.locator("input[name=telefono]") })
    .getByText("Guardar cambios")
    .click();
  await otra.getByText("Cliente guardado").waitFor();
  await otra.close();
  const guardar = page
    .locator("form")
    .filter({ has: page.locator("input[name=telefono]") })
    .getByText("Guardar cambios");
  await page.locator("input[name=telefono]").fill("5598765432");
  await page.locator("input[name=notas]").fill("Visita pendiente");
  await guardar.click();
  await page.getByText("Otra persona modificó esta ficha").waitFor();
  assert.ok(await boton("Revisar ficha").isDisabled());
  await page.getByLabel("Conservar Teléfono").selectOption("local");
  await boton("Revisar ficha").click();
  assert.equal(
    await page.locator("input[name=domicilio1]").inputValue(),
    "Calle nueva 2",
  );
  assert.equal(
    await page.locator("input[name=notas]").inputValue(),
    "Visita pendiente",
  );
  assert.equal(
    await page.locator("input[name=telefono]").inputValue(),
    "5598765432",
  );
  await guardar.click();
  await page.getByText("Cliente guardado").waitFor();
  await page.getByLabel("Crédito autorizado").click();
  await page.locator("input[name=limite_credito]").fill("600");
  await boton("Guardar crédito").click();
  await page.getByText("Disponible · $600.00").waitFor();
  page.once("dialog", (d) => d.dismiss());
  await boton("Dar de baja").click();
  await page.getByText(/Baja cancelada/).waitFor();
  page.once("dialog", (d) => d.accept());
  await boton("Dar de baja").click();
  await page.getByText("Cliente retirado del directorio activo.").waitFor();
  await page.getByText("Clientes retirados").click();
  await page.locator("select").first().selectOption("1");
  await boton(/^410$/).click();
  await page.getByText("Filtros de papel").waitFor();
  await boton("Cerrar ticket").click();
  await page.evaluate(() =>
    Object.defineProperty(window, "showSaveFilePicker", { value: undefined }),
  );
  await boton("Exportar CSV").click();
  const [csv] = await Promise.all([
    page.waitForEvent("download"),
    boton("Confirmar descarga").click(),
  ]);
  assert.equal(await csv.failure(), null);
  assert.ok(csv.suggestedFilename().endsWith(".csv"));
  console.log("Chrome OK · crédito, baja, histórico y CSV");
} finally {
  await browser?.close();
  await vista?.close();
  api.close();
}
