import { PNG } from "pngjs";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// CU14. Solo se admiten referencias generadas por esta aplicación.
// No aceptar nombres de archivo, URLs ni rutas enviadas por el navegador.
const prefijo = "data:image/png;base64,";
export function logotipos(directorio) {
  const memoria = new Map();
  return {
    async guardar(valor) {
      if (valor === null) return null;
      let bytes;
      try {
        if (typeof valor !== "string" || !valor.startsWith(prefijo))
          throw Error();
        const original = Buffer.from(valor.slice(prefijo.length), "base64");
        if (
          original.length > 300000 ||
          original.readUInt32BE(16) > 384 ||
          original.readUInt32BE(20) > 192
        )
          throw Error();
        const png = PNG.sync.read(original, { checkCRC: true });
        bytes = PNG.sync.write(png);
      } catch {
        throw Object.assign(new Error("Imagen inválida"), {
          status: 422,
          campo: "logotipo",
        });
      }
      const nombre = createHash("sha256").update(bytes).digest("hex") + ".png";
      if (directorio) {
        await mkdir(directorio, { recursive: true });
        await writeFile(join(directorio, nombre), bytes, { mode: 0o600 });
      } else memoria.set(nombre, bytes);
      return nombre;
    },
    async presentar({ logo_ruta, ...datos }) {
      let logo = null;
      if (logo_ruta && /^[a-f0-9]{64}\.png$/.test(logo_ruta)) {
        try {
          const bytes = directorio
            ? await readFile(join(directorio, logo_ruta))
            : memoria.get(logo_ruta);
          if (
            bytes &&
            createHash("sha256").update(bytes).digest("hex") + ".png" ===
              logo_ruta
          )
            logo = prefijo + bytes.toString("base64");
        } catch (e) {
          if (e.code !== "ENOENT") throw e;
        }
      }
      return {
        ...datos,
        logo,
        logo_no_disponible: !!logo_ruta && !logo,
        incluir_precio_unitario: !!datos.incluir_precio_unitario,
        descripcion_completa: !!datos.descripcion_completa,
        imprimir_datos_cliente: !!datos.imprimir_datos_cliente,
      };
    },
  };
}
