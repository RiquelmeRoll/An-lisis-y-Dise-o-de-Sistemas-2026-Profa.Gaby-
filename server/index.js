import { crearApi } from "./api.js";
import { equipoLocal } from "./red.js";
import { demo } from "./demo.js";
import { mysqlRepo } from "./mysql.js";
import { join } from "node:path";
import { homedir } from "node:os";
import { createHash } from "node:crypto";

// Solo desarrollo local mientras se integra la autenticación del POS.
const repo = process.argv.includes("--demo") ? demo() : mysqlRepo(process.env);
// Mantener los archivos fuera de las rutas públicas de Vite. Separar demo y bases.
const origen = [
  process.cwd(),
  repo.modo,
  process.env.DB_HOST,
  process.env.DB_PORT,
  process.env.DB_NAME,
];
const clave = createHash("sha256")
  .update(JSON.stringify(origen))
  .digest("hex")
  .slice(0, 16);
const directorio = join(
  process.env.LOCALAPPDATA || homedir(),
  "Abarrotec",
  "simulaciones",
  repo.modo + "-" + clave,
);
const red = equipoLocal(
  repo.modo === "demo"
    ? { demo: true }
    : {
        directorio: join(
          process.env.LOCALAPPDATA || homedir(),
          "Abarrotec",
          "equipos",
          clave,
        ),
        principal: process.env.CAJA_PRINCIPAL_URL,
        clave: process.env.CAJA_RED_CLAVE,
      },
);
const carpetaLogos =
  repo.modo === "demo"
    ? undefined
    : process.env.TICKET_LOGOS_DIR ||
      join(process.env.LOCALAPPDATA || homedir(), "Abarrotec", "logos", clave);
crearApi(repo, undefined, directorio, red, carpetaLogos).listen(
  3001,
  "127.0.0.1",
  () => console.log("API local en 3001 · " + repo.modo),
);
