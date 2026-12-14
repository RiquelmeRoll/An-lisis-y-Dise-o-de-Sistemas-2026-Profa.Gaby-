import React, { useState, useEffect } from "react";
import { Ticket } from "./Ticket.jsx";
import { Credito, Historial, Exportar, RevisarCambios } from "./Clientes.jsx";
import { createRoot } from "react-dom/client";
import { ControlCaja } from "./ControlCaja.jsx";
import { RedCajas } from "./RedCajas.jsx";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Alert,
  TextField,
  Button,
  Switch,
  FormControlLabel,
  CircularProgress,
} from "@mui/material";
import {
  IconUsers,
  IconSettings,
  IconFileInvoice,
  IconBuildingStore,
  IconPlus,
  IconSearch,
  IconCheck,
} from "@tabler/icons-react";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/700.css";
import "./style.css";

// Paleta y componentes Material UI de referencia de Berry v3.5.0.
const tema = createTheme({
  palette: {
    primary: { main: "#673ab7" },
    secondary: { main: "#2196f3" },
    text: { primary: "#121926" },
  },
  shape: { borderRadius: 9 },
  typography: { button: { textTransform: "none" } },
});
const paginas = [
  [
    "Clientes",
    IconUsers,
    "Administra los datos de contacto y el domicilio de tus clientes.",
  ],
  [
    "Configuración",
    IconSettings,
    "Define cómo se cobran las ventas de tu tienda.",
  ],
  [
    "Facturación",
    IconFileInvoice,
    "Consulta los comprobantes por tipo y periodo de emisión.",
  ],
];
// Un único cliente HTTP para los tres módulos. Los errores se muestran en la vista de origen.
async function api(ruta, method = "GET", datos) {
  const resp = await fetch("/api/v1/" + ruta, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  const json = await resp.json().catch(() => null);
  if (json?.error?.codigo === "FICHA_MODIFICADA")
    throw Object.assign(new Error("La ficha cambió"), {
      actual: json.error.actual,
    });
  const mensajes = {
    CAJA_INVALIDA: "Revisa el nombre y los datos de la caja.",
    CAJA_DUPLICADA: "Ya existe una caja con ese nombre en esta configuración.",
    CORTE_ABIERTO: "Cierra el corte antes de desactivar esta caja.",
    CAJA_LOCAL: "Asigna otra caja a este equipo antes de desactivarla.",
    DIRECCION_NO_PERMITIDA:
      "Usa la dirección de la principal autorizada por el servidor.",
    PRINCIPAL_INACCESIBLE:
      "No hay conexión con la principal. Verifica el resultado de la última operación antes de reanudar.",
    DATOS_NO_DISPONIBLES:
      "La principal responde, pero su servicio de datos no está disponible.",
    PRINCIPAL_INVALIDA:
      "Verifica que sea otra caja de la misma instalación y comparta la base de datos.",
    ORIGINAL_NO_DISPONIBLE:
      "No se pudo verificar el documento original. Recupera el archivo antes de continuar.",
    ESTADO_MODIFICADO: "El estado cambió. Vuelve a abrir el comprobante.",
    SALDO_PENDIENTE:
      "No se puede retirar al cliente mientras tenga saldo pendiente.",
    LIMITE_INFERIOR_AL_SALDO:
      "El límite no puede ser inferior al saldo pendiente.",
    SIN_PERMISO: "No tienes permiso para esta operación.",
  };
  if (mensajes[json?.error?.codigo])
    throw new Error(mensajes[json.error.codigo]);
  if (json?.error?.codigo === "TICKET_YA_SIMULADO")
    throw new Error("Un ticket ya tiene una simulación vigente.");
  if (json?.error?.campo === "tickets_cobrados_sin_factura")
    throw new Error(
      "Verifica que cada folio exista, esté cobrado y no tenga factura vigente.",
    );
  if (!resp.ok)
    throw new Error(
      json?.error?.campo
        ? "Revisa el campo " + json.error.campo.replaceAll("_", " ")
        : "No se pudo completar la operación. Verifica la API y su conexión.",
    );
  return json;
}
function App() {
  const [pagina, ir] = useState(0);
  const [modo, setModo] = useState("");
  const [titulo, Icono, descripcion] = paginas[pagina];
  const Vista = [Clientes, Configuracion, Facturas][pagina];
  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />
      <header>
        <strong>
          <IconBuildingStore size={30} /> Abarrotec
        </strong>
        <span>Punto de venta</span>
        {modo === "demo" && <b>Demo · Datos temporales</b>}
      </header>
      <div className="layout">
        <nav>
          <small>Administración</small>
          {paginas.map(([nombre, I], i) => (
            <button
              key={nombre}
              aria-current={pagina === i ? "page" : undefined}
              onClick={() => ir(i)}
            >
              <I size={21} />
              {nombre}
            </button>
          ))}
        </nav>
        <main>
          <div className="hero">
            <div>
              <h1>{titulo}</h1>
              {descripcion}
            </div>
            <Icono size={82} stroke={1.3} />
          </div>
          <Vista setModo={setModo} />
        </main>
      </div>
    </ThemeProvider>
  );
}
// Descartar consultas viejas si se cambia de periodo o se abandona el módulo.
function Consulta({ ruta, setModo, children }) {
  const [resultado, set] = useState({});
  const [intento, reintentar] = useState(0);
  useEffect(() => {
    let activo = true;
    api(ruta)
      .then(({ data, modo }) => {
        if (activo) {
          setModo(modo);
          set({ data, ruta });
        }
      })
      .catch((e) => {
        if (activo) set({ error: e.message, ruta });
      });
    return () => {
      activo = false;
    };
  }, [ruta, intento, setModo]);
  if (resultado.ruta !== ruta) return <CircularProgress />;
  if (resultado.error)
    return (
      <Alert
        severity="error"
        action={
          <Button onClick={() => reintentar(intento + 1)}>Reintentar</Button>
        }
      >
        {resultado.error}
      </Alert>
    );
  return children(resultado.data);
}
const campos = {
  nombres: "Nombres",
  apellidos: "Apellidos",
  telefono: "Teléfono",
  correo_electronico: "Correo electrónico",
  domicilio1: "Calle y número",
  domicilio2: "Interior o referencia",
  colonia: "Colonia",
  municipio: "Municipio",
  estado_geografico: "Estado",
  codigo_postal: "Código postal",
  notas: "Notas",
};
function Clientes(props) {
  return (
    <Consulta {...props} ruta="clientes">
      {(lista) => (
        <Consulta {...props} ruta="clientes/permisos">
          {(permisos) => (
            <Directorio
              permisos={permisos}
              inicial={lista}
              setModo={props.setModo}
            />
          )}
        </Consulta>
      )}
    </Consulta>
  );
}
// Mantener la ficha seleccionada visible aun al filtrar el directorio.
function Directorio({ inicial, setModo, permisos }) {
  const [retirado, consultar] = useState("");
  const [lista, setLista] = useState(inicial);
  const [q, buscar] = useState("");
  const [ficha, elegir] = useState({});
  const [conflicto, revisar] = useState(null);
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  const visibles = lista.filter((c) =>
    [c.nombres, c.apellidos, c.telefono, c.folio]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  async function guardar(e) {
    e.preventDefault();
    const id = ficha.id_cliente;
    const borrador = Object.fromEntries(new FormData(e.currentTarget));
    esperar(true);
    try {
      const { data } = await api(
        id ? "clientes/" + id : "clientes",
        id ? "PUT" : "POST",
        { ...borrador, version: ficha.version },
      );
      setLista(
        id
          ? lista.map((c) => (c.id_cliente === id ? data : c))
          : [data, ...lista],
      );
      elegir(data);
      buscar("");
      avisar(<Alert severity="success">Cliente guardado</Alert>);
    } catch (e) {
      if (e.actual) return revisar({ actual: e.actual, borrador });
      avisar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  function abrir(c) {
    elegir(c);
    avisar(null);
  }
  async function baja() {
    esperar(true);
    try {
      const ruta = "clientes/" + ficha.id_cliente;
      const { data: compras } = await api(ruta + "/compras");
      if (
        !window.confirm(
          "¿Retirar a " +
            ficha.nombres +
            " " +
            (ficha.apellidos ?? "") +
            " del directorio activo?\nCompras cobradas: " +
            compras.length +
            ". Se conservarán sus tickets y facturas. No estará disponible para nuevas operaciones.",
        )
      ) {
        avisar(
          <Alert severity="info">
            Baja cancelada. No se hicieron cambios.
          </Alert>,
        );
        return;
      }
      await api(ruta + "/baja", "POST", { confirmado: true });
      setLista(lista.filter((c) => c.id_cliente !== ficha.id_cliente));
      elegir({});
      consultar("");
      avisar(
        <Alert severity="success">
          Cliente retirado del directorio activo.
        </Alert>,
      );
    } catch (e) {
      avisar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <div className="columns">
      <section>
        <h2>
          Directorio <em>{visibles.length}</em>
        </h2>
        <TextField
          fullWidth
          size="small"
          label="Nombre, teléfono o folio"
          InputProps={{ endAdornment: <IconSearch size={18} /> }}
          value={q}
          onChange={(e) => buscar(e.target.value)}
        />
        <div className="list">
          {visibles.map((c) => (
            <button
              disabled={ocupado}
              key={c.id_cliente}
              aria-current={
                c.id_cliente === ficha.id_cliente ? "true" : undefined
              }
              onClick={() => abrir(c)}
            >
              <i>
                {c.nombres[0]}
                {c.apellidos?.[0]}
              </i>
              <div>
                {c.nombres} {c.apellidos}
                <small>
                  {c.folio ? "Folio " + c.folio : "Sin folio"} · {c.telefono}
                </small>
              </div>
            </button>
          ))}
          {!visibles.length && <p>Sin clientes para mostrar.</p>}
        </div>
        {permisos.exportar && <Exportar api={api} />}
        {permisos.historial && (
          <details>
            <summary>Clientes retirados</summary>
            <Consulta
              key={lista.length}
              ruta="clientes/retirados"
              setModo={setModo}
            >
              {(historico) =>
                historico.length ? (
                  <>
                    <TextField
                      fullWidth
                      select
                      SelectProps={{ native: true }}
                      size="small"
                      label="Historial de cliente inactivo"
                      InputLabelProps={{ shrink: true }}
                      value={retirado}
                      onChange={(e) => consultar(e.target.value)}
                    >
                      <option value="">Selecciona un cliente</option>
                      {historico.map((c) => (
                        <option key={c.id_cliente} value={c.id_cliente}>
                          {c.nombres} {c.apellidos} · #{c.id_cliente}
                        </option>
                      ))}
                    </TextField>
                    {retirado && (
                      <Consulta
                        key={retirado}
                        ruta={"clientes/" + retirado + "/compras"}
                        setModo={setModo}
                      >
                        {(compras) => (
                          <Historial
                            compras={compras}
                            id={retirado}
                            api={api}
                          />
                        )}
                      </Consulta>
                    )}
                  </>
                ) : (
                  <p>Sin clientes retirados.</p>
                )
              }
            </Consulta>
          </details>
        )}
      </section>
      <section>
        {conflicto && (
          <RevisarCambios
            {...conflicto}
            original={ficha}
            campos={campos}
            cancelar={() => revisar(null)}
            aplicar={(fusion) => {
              const { actual } = conflicto;
              setLista(
                lista.map((c) =>
                  c.id_cliente === actual.id_cliente ? actual : c,
                ),
              );
              elegir({ ...actual, borrador: fusion });
              revisar(null);
              avisar(
                <Alert severity="info">
                  Revisa la ficha y guarda para confirmar los cambios.
                </Alert>,
              );
            }}
          />
        )}
        <form onSubmit={guardar} key={ficha.version ?? "nuevo"}>
          <div className="row">
            <h2>{ficha.id_cliente ? "Editar cliente" : "Nuevo cliente"}</h2>
            <Button
              type="reset"
              disabled={ocupado}
              startIcon={<IconPlus />}
              onClick={() => abrir({})}
            >
              Nuevo cliente
            </Button>
          </div>
          <div className="fields">
            {Object.entries(campos).map(([k, label], i) => (
              <React.Fragment key={k}>
                {[0, 4].includes(i) && (
                  <h3>{i ? "Domicilio" : "Datos de contacto"}</h3>
                )}
                <TextField
                  label={label}
                  name={k}
                  defaultValue={ficha.borrador?.[k] ?? ficha[k] ?? ""}
                  disabled={ocupado}
                  size="small"
                  required={i < 5}
                  type={i === 3 ? "email" : "text"}
                  inputProps={{
                    pattern:
                      i === 2 ? "[0-9]{10}" : i === 9 ? "[0-9]{5}" : undefined,
                  }}
                  helperText={i === 2 ? "10 dígitos" : undefined}
                />
              </React.Fragment>
            ))}
          </div>
          {aviso}
          <Guardar ocupado={ocupado} />
        </form>
        {ficha.id_cliente && (
          <div key={ficha.id_cliente}>
            {permisos.credito && (
              <Consulta
                ruta={"clientes/" + ficha.id_cliente + "/credito"}
                setModo={setModo}
              >
                {(datos) => (
                  <Credito api={api} id={ficha.id_cliente} inicial={datos} />
                )}
              </Consulta>
            )}
            <Editor
              ruta={"clientes/" + ficha.id_cliente + "/fiscal"}
              setModo={setModo}
              fiscal
            />
            {permisos.historial && (
              <details>
                <summary>Historial de compras</summary>
                <Consulta
                  ruta={"clientes/" + ficha.id_cliente + "/compras"}
                  setModo={setModo}
                >
                  {(compras) => (
                    <Historial
                      compras={compras}
                      id={ficha.id_cliente}
                      api={api}
                    />
                  )}
                </Consulta>
              </details>
            )}
            {permisos.baja && permisos.historial && (
              <Button color="error" disabled={ocupado} onClick={baja}>
                Dar de baja
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
function Guardar({ ocupado }) {
  return (
    <footer>
      <Button
        variant="contained"
        type="submit"
        disabled={ocupado}
        startIcon={<IconCheck />}
      >
        {ocupado ? "Guardando…" : "Guardar cambios"}
      </Button>
    </footer>
  );
}

// El esquema v5 crea la configuración inicial con identificador 1.
const rutaConfig = "configuracion/1";
function Configuracion(props) {
  const [revision, refrescar] = useState(0);
  return (
    <>
      <Consulta key={revision} {...props} ruta="configuracion/cajas">
        {(cajas) => (
          <ControlCaja
            cajas={cajas}
            api={api}
            Consulta={Consulta}
            setModo={props.setModo}
          />
        )}
      </Consulta>
      <Consulta {...props} ruta="configuracion/red">
        {(datos) => (
          <RedCajas
            api={api}
            inicial={datos}
            refrescar={() => refrescar((n) => n + 1)}
          />
        )}
      </Consulta>
      <Consulta {...props} ruta={rutaConfig}>
        {(data) => <Ajustes inicial={data} />}
      </Consulta>
      <Consulta {...props} ruta={rutaConfig + "/ticket"}>
        {(inicial) => (
          <Ticket inicial={inicial} api={api} ruta={rutaConfig + "/ticket"} />
        )}
      </Consulta>
    </>
  );
}
function Ajustes({ inicial }) {
  const [c, set] = useState(inicial);
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  function cambiar(valores) {
    set({ ...c, ...valores });
    avisar(null);
  }
  async function guardar(e) {
    e.preventDefault();
    esperar(true);
    try {
      const { data } = await api(rutaConfig, "PUT", c);
      set(data);
      avisar(<Alert severity="success">Configuración guardada</Alert>);
    } catch (e) {
      avisar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <section>
      <h2>{c.nombre_negocio}</h2>
      <form onSubmit={guardar}>
        <h3>Formas de pago</h3>
        <div className="fields">
          {c.pagos.map((p) => (
            <FormControlLabel
              key={p.id_forma_pago}
              label={p.nombre}
              control={
                <Switch
                  disabled={ocupado}
                  checked={p.habilitada}
                  onChange={() =>
                    cambiar({
                      pagos: c.pagos.map((x) =>
                        x === p ? { ...x, habilitada: !p.habilitada } : x,
                      ),
                    })
                  }
                />
              }
            />
          ))}
        </div>
        <h3>Impuestos</h3>
        <div className="row">
          <TextField
            disabled={ocupado}
            label="IVA predeterminado (%)"
            type="number"
            required
            size="small"
            inputProps={{ min: 0, max: 999.99, step: 0.01 }}
            value={c.iva_tasa_default}
            onChange={(e) => cambiar({ iva_tasa_default: e.target.value })}
          />
          <FormControlLabel
            label="Los precios incluyen IVA"
            control={
              <Switch
                disabled={ocupado}
                checked={c.precios_incluyen_iva}
                onChange={() =>
                  cambiar({ precios_incluyen_iva: !c.precios_incluyen_iva })
                }
              />
            }
          />
        </div>
        {aviso}
        <Guardar ocupado={ocupado} />
      </form>
    </section>
  );
}
// Los importes llegan como cadenas decimales y solo se formatean para mostrar.
const dinero = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});
function Facturas(props) {
  const [texto, escribir] = useState("");
  const [busqueda, buscar] = useState("");
  const [estado, filtrar] = useState("");
  const [error, avisar] = useState("");
  const [exportando, esperar] = useState(false);
  const hoy = new Date();
  const [mes, periodo] = useState(
    hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0"),
  );
  const [tipo, cambiar] = useState("por_venta");
  const ruta =
    "facturacion/facturas?" +
    new URLSearchParams({ tipo, periodo: mes, busqueda, estado });
  async function exportar() {
    esperar(true);
    avisar("");
    try {
      const { data } = await api(ruta + "&formato=xlsx");
      descargarArchivo(data);
    } catch (e) {
      avisar(e.message);
    } finally {
      esperar(false);
    }
  }
  return (
    <section>
      <div className="row">
        <div>
          {["por_venta", "global", "clientes", "simular"].map((t) => (
            <Button
              key={t}
              variant={tipo === t ? "contained" : "text"}
              onClick={() => {
                cambiar(t);
                avisar("");
                escribir("");
                buscar("");
                filtrar("");
              }}
            >
              {t === "simular"
                ? "Simulación"
                : t === "clientes"
                  ? "Clientes de facturación"
                  : t === "global"
                    ? "Globales"
                    : "Por venta"}
            </Button>
          ))}
        </div>
        {["por_venta", "global"].includes(tipo) && (
          <TextField
            size="small"
            type="month"
            label="Periodo"
            InputLabelProps={{ shrink: true }}
            value={mes}
            onChange={(e) => periodo(e.target.value)}
          />
        )}
      </div>
      {["por_venta", "global"].includes(tipo) && (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            buscar(texto.trim());
            avisar("");
          }}
        >
          <TextField
            size="small"
            label="Cliente, folio, ticket o UUID"
            value={texto}
            onChange={(e) => escribir(e.target.value)}
            inputProps={{ maxLength: 150 }}
          />
          <TextField
            size="small"
            select
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            label="Estado"
            value={estado}
            onChange={(e) => filtrar(e.target.value)}
          >
            <option value="">Todos los estados</option>
            <option value="vigente">Vigente</option>
            <option value="cancelada">Cancelada</option>
            <option value="cancelacion solicitada">
              Cancelación solicitada
            </option>
          </TextField>
          <Button type="submit" variant="outlined">
            Buscar
          </Button>
          <Button
            onClick={() => {
              escribir("");
              buscar("");
              filtrar("");
              avisar("");
            }}
          >
            Limpiar
          </Button>
        </form>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {tipo === "simular" ? (
        <Simulador {...props} />
      ) : tipo === "clientes" ? (
        <Receptores {...props} />
      ) : mes ? (
        <Consulta {...props} ruta={ruta}>
          {(lista) =>
            lista.length ? (
              <div className="scroll">
                <div className="row">
                  <span>
                    {lista.length} comprobantes {busqueda && "· " + busqueda}
                  </span>
                  <Button
                    variant="outlined"
                    onClick={exportar}
                    disabled={exportando || texto.trim() !== busqueda}
                  >
                    Exportar a Excel
                  </Button>
                </div>
                <table>
                  <thead>
                    <tr>
                      {[
                        "Fecha",
                        "Serie y folio",
                        "Cliente",
                        "Subtotal",
                        "Impuestos",
                        "Total",
                        "Ticket",
                        "Estado",
                        "UUID",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((f) => (
                      <tr key={f.id_factura}>
                        <td>{f.fecha_emision.slice(0, 10)}</td>
                        <td>
                          {f.serie} {f.folio}
                        </td>
                        <td>{f.cliente}</td>
                        {["subtotal", "impuestos", "total"].map((k) => (
                          <td key={k}>{dinero.format(f[k])}</td>
                        ))}
                        <td>{f.folio_venta ?? "—"}</td>
                        <td>
                          <em className={f.estado === "vigente" ? "ok" : ""}>
                            {f.estado}
                          </em>
                        </td>
                        <td>{f.uuid ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>
                No hay comprobantes para el periodo y los filtros seleccionados.
              </p>
            )
          }
        </Consulta>
      ) : (
        <p>Selecciona un periodo.</p>
      )}
    </section>
  );
}
// Lista independiente para no mezclar ejercicios y facturas compartidas.
function Simulador({ setModo }) {
  const ruta = "facturacion/simulaciones";
  const [tipo, elegir] = useState("por_venta");
  const [revision, actualizar] = useState(0);
  const [ocupado, esperar] = useState(false);
  const [aviso, avisar] = useState(null);
  async function enviar(e, id) {
    e.preventDefault();
    const form = e.currentTarget;
    const campos = new FormData(form);
    const datos = Object.fromEntries(campos);
    const cuerpo = id
      ? datos
      : {
          tipo,
          folios: campos.getAll("folios").map(Number),
          fecha: datos.fecha,
          frecuencia: datos.frecuencia,
          id_cliente: Number(datos.cliente),
        };
    esperar(true);
    try {
      await api(id ? ruta + "/" + id + "/cancelacion" : ruta, "POST", cuerpo);
      if (!id && tipo === "por_venta") form.reset();
      actualizar((n) => n + 1);
      avisar(
        <Alert severity="success">
          {id ? "Cancelación simulada" : "Timbrado simulado"}
        </Alert>,
      );
    } catch (err) {
      avisar(<Alert severity="error">{err.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <>
      <Alert severity="info">
        Ejercicio académico sin validez fiscal. Los comprobantes se conservan en
        este equipo.
      </Alert>
      <h3>Simular timbrado</h3>
      <form onSubmit={(e) => enviar(e)}>
        <div className="fields">
          <TextField
            select
            SelectProps={{ native: true }}
            label="Tipo"
            value={tipo}
            onChange={(e) => elegir(e.target.value)}
          >
            <option value="por_venta">Individual</option>
            <option value="global">Global</option>
          </TextField>
          {tipo === "por_venta" && (
            <TextField
              required
              name="folios"
              label="Folio del ticket"
              inputProps={{ pattern: "[0-9]+" }}
            />
          )}
          {tipo === "por_venta" && (
            <Consulta ruta="clientes" setModo={setModo}>
              {(lista) => (
                <TextField
                  required
                  select
                  name="cliente"
                  label="Receptor"
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ native: true }}
                  defaultValue=""
                >
                  <option value="">Selecciona un cliente</option>
                  {lista.map((c) => (
                    <option key={c.id_cliente} value={c.id_cliente}>
                      {c.nombres} {c.apellidos} · #{c.id_cliente}
                    </option>
                  ))}
                </TextField>
              )}
            </Consulta>
          )}
        </div>
        {tipo === "global" ? (
          <Periodo
            revision={revision}
            ruta={ruta}
            setModo={setModo}
            ocupado={ocupado}
          />
        ) : (
          <Button type="submit" disabled={ocupado} variant="contained">
            Simular timbrado
          </Button>
        )}
      </form>
      {aviso}
      <h3>Comprobantes simulados</h3>
      <Consulta key={revision} ruta={ruta} setModo={setModo}>
        {(lista) =>
          lista.length ? (
            lista.map((s) => (
              <details key={s.id}>
                <summary>
                  {s.receptor} · Ticket {s.folios.join(", ")} ·{" "}
                  {dinero.format(s.total)} · {s.estado}
                </summary>
                <p style={{ overflowWrap: "anywhere" }}>
                  {s.id} · {new Date(s.fecha).toLocaleString("es-MX")}
                </p>
                <Detalle s={s} ruta={ruta} />
                {s.estado === "vigente" ? (
                  <CancelarSimulacion
                    ocupado={ocupado}
                    enviar={(e) => enviar(e, s.id)}
                  />
                ) : (
                  <p>
                    Motivo {s.motivo} {s.uuid_sustitucion}
                  </p>
                )}
              </details>
            ))
          ) : (
            <p>Aún no hay simulaciones.</p>
          )
        }
      </Consulta>
    </>
  );
}
// Elegir una fecha de referencia y consultar tickets según el calendario de la tienda.
function Periodo({ revision, ruta, setModo, ocupado }) {
  const hoy = new Date();
  const [fecha, fechar] = useState(
    [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, "0"),
      String(hoy.getDate()).padStart(2, "0"),
    ].join("-"),
  );
  const [frecuencia, cambiar] = useState("diaria");
  const url = ruta + "/tickets?frecuencia=" + frecuencia + "&fecha=" + fecha;
  return (
    <>
      <div className="fields">
        <TextField
          select
          SelectProps={{ native: true }}
          name="frecuencia"
          label="Periodicidad"
          value={frecuencia}
          onChange={(e) => cambiar(e.target.value)}
        >
          <option value="diaria">Diaria</option>
          <option value="semanal">Semanal · lunes a domingo</option>
          <option value="mensual">Mensual</option>
        </TextField>
        <TextField
          required
          type="date"
          name="fecha"
          label="Fecha de referencia"
          InputLabelProps={{ shrink: true }}
          value={fecha}
          onChange={(e) => fechar(e.target.value)}
        />
      </div>
      {fecha && (
        <Consulta key={url + revision} ruta={url} setModo={setModo}>
          {(data) => <Tickets {...data} ocupado={ocupado} />}
        </Consulta>
      )}
    </>
  );
}
// Al cambiar de periodo la selección se descarta para no mezclar tickets.
function Tickets({ tickets, periodo, ocupado }) {
  const [seleccion, marcar] = useState([]);
  if (!tickets.length)
    return <p>No hay tickets disponibles en este periodo.</p>;
  const total = tickets
    .filter((t) => seleccion.includes(t.folio))
    .reduce((a, t) => a + Number(t.total.replace(".", "")), 0);
  return (
    <>
      <div className="row">
        <span>
          Desde {periodo.desde} hasta antes de {periodo.hasta}
        </span>
        <Button
          type="button"
          onClick={() =>
            marcar(
              seleccion.length ? [] : tickets.slice(0, 100).map((t) => t.folio),
            )
          }
        >
          {seleccion.length
            ? "Quitar selección"
            : tickets.length > 100
              ? "Seleccionar primeros 100"
              : "Seleccionar todos"}
        </Button>
      </div>
      <div className="scroll" style={{ maxHeight: 300 }}>
        <table>
          <thead>
            <tr>
              <th>Ticket</th>
              <th>Fecha de pago</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.folio}>
                <td>
                  <label>
                    <input
                      type="checkbox"
                      name="folios"
                      value={t.folio}
                      checked={seleccion.includes(t.folio)}
                      disabled={
                        !seleccion.includes(t.folio) && seleccion.length >= 100
                      }
                      onChange={(e) =>
                        marcar(
                          e.target.checked
                            ? [...seleccion, t.folio]
                            : seleccion.filter((f) => f !== t.folio),
                        )
                      }
                    />{" "}
                    {t.folio}
                  </label>
                </td>
                <td>{t.fecha_hora_pago}</td>
                <td>{dinero.format(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer>
        <Button
          type="submit"
          variant="contained"
          disabled={!seleccion.length || ocupado}
        >
          Simular timbrado · {seleccion.length} · {dinero.format(total / 100)}
        </Button>
      </footer>
    </>
  );
}
// La API envía el archivo en JSON. Liberar la URL tras iniciar la descarga.
// Decodificar únicamente al descargar. La comunicación entre módulos sigue en JSON.
function descargarArchivo(data) {
  const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
  const enlace = document.createElement("a");
  enlace.href = URL.createObjectURL(new Blob([bytes], { type: data.mime }));
  enlace.download = data.nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}
function Detalle({ s, ruta }) {
  const [destino, escribir] = useState("");
  const [preparando, esperar] = useState(false);
  const [ultima, registrar] = useState(s.ultima_preparacion);
  async function preparar(e) {
    e.preventDefault();
    if (
      !window.confirm(
        "¿Preparar el correo para " +
          destino +
          " con PDF y XML originales? Se descargará un borrador sin enviar.",
      )
    )
      return;
    esperar(true);
    avisar("");
    try {
      const { data } = await api(ruta + "/" + s.id + "/correo", "POST", {
        destino,
        confirmado: true,
      });
      descargarArchivo(data);
      registrar(data.ultima_preparacion);
    } catch (e) {
      avisar(e.message);
    } finally {
      esperar(false);
    }
  }
  const [error, avisar] = useState("");
  async function descargar(formato) {
    try {
      avisar("");
      const { data } = await api(ruta + "/" + s.id + "/archivo/" + formato);
      descargarArchivo(data);
    } catch (e) {
      avisar(e.message);
    }
  }
  return (
    <>
      {s.periodo && (
        <p>
          Global {s.periodo.frecuencia} · Inicio {s.periodo.desde}
        </p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Ticket",
                "Producto",
                "Cantidad",
                "Precio unitario",
                "IVA",
                "Importe",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.conceptos.map((c, i) => (
              <tr key={i}>
                <td>{c.folio}</td>
                <td>{c.descripcion}</td>
                <td>{c.cantidad}</td>
                <td>{dinero.format(c.precio_unitario)}</td>
                <td>{c.tasa_iva}%</td>
                <td>{dinero.format(c.importe)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <Button onClick={() => descargar("pdf")}>Descargar PDF</Button>
        <Button onClick={() => descargar("xml")}>Descargar XML</Button>
      </p>
      {s.estado === "cancelada" && (
        <Alert severity="warning">
          Comprobante cancelado. Las copias originales conservan el estado de
          emisión.
        </Alert>
      )}
      <h3>Correo con PDF y XML originales</h3>
      <form className="row" onSubmit={preparar}>
        <TextField
          size="small"
          required
          type="email"
          label="Correo del receptor"
          value={destino}
          onChange={(e) => escribir(e.target.value)}
        />
        <Button disabled={preparando} type="submit" variant="outlined">
          Preparar correo
        </Button>
      </form>
      <p>
        Abre el borrador .eml en tu aplicación de correo para revisarlo y
        enviarlo.
      </p>
      {ultima && (
        <p>
          Último borrador preparado · {new Date(ultima).toLocaleString("es-MX")}
        </p>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </>
  );
}
// El motivo 01 requiere identificar el comprobante sustituto.
function CancelarSimulacion({ enviar, ocupado }) {
  const [motivo, cambiar] = useState("");
  return (
    <form onSubmit={enviar}>
      <div className="fields">
        <TextField
          select
          required
          name="motivo"
          label="Motivo"
          SelectProps={{ native: true }}
          InputLabelProps={{ shrink: true }}
          value={motivo}
          onChange={(e) => cambiar(e.target.value)}
        >
          <option value="">Selecciona un motivo</option>
          {["01", "02", "03", "04"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </TextField>
        {motivo === "01" && (
          <TextField
            required
            name="uuid_sustitucion"
            label="UUID sustituto"
            helperText="UUID sin el prefijo SIM-"
          />
        )}
      </div>
      <Button disabled={ocupado} type="submit" color="error">
        Simular cancelación
      </Button>
    </form>
  );
}
// CU7 comparte la misma ficha en ambos módulos. Remontar al cambiar de
// receptor evita mostrar o enviar datos del cliente anterior.
function Receptores({ setModo }) {
  const [id, elegir] = useState("");
  return (
    <Consulta ruta="clientes" setModo={setModo}>
      {(lista) => (
        <>
          <TextField
            select
            SelectProps={{ native: true }}
            InputLabelProps={{ shrink: true }}
            label="Cliente"
            value={id}
            fullWidth
            onChange={(e) => elegir(e.target.value)}
          >
            <option value="">Selecciona un cliente</option>
            {lista.map((c) => (
              <option key={c.id_cliente} value={c.id_cliente}>
                {c.nombres} {c.apellidos} · #{c.id_cliente}
              </option>
            ))}
          </TextField>
          {id && (
            <Editor
              key={id}
              ruta={"clientes/" + id + "/fiscal"}
              fiscal
              setModo={setModo}
            />
          )}
        </>
      )}
    </Consulta>
  );
}
// La edición fiscal se comparte entre Clientes y Facturación.
function Editor({ ruta, setModo }) {
  const campos = {
    rfc: ["RFC", 13],
    razon_social: ["Razón social", 150],
    codigo_postal_fiscal: ["Código postal fiscal", 5],
    regimen_fiscal: ["Clave de régimen fiscal", 5],
    uso_cfdi: ["Uso de CFDI", 5],
  };
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  async function guardar(e) {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.currentTarget));
    esperar(true);
    try {
      await api(ruta, "PUT", datos);
      avisar(<Alert severity="success">Cambios guardados</Alert>);
    } catch (error) {
      avisar(<Alert severity="error">{error.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <details open>
      <summary>Datos fiscales</summary>
      <Consulta ruta={ruta} setModo={setModo}>
        {(datos) => (
          <form onSubmit={guardar} onChange={() => avisar(null)}>
            <div className="fields">
              {Object.entries(campos).map(([key, [label, maxLength]]) => (
                <TextField
                  key={key}
                  name={key}
                  label={label}
                  size="small"
                  disabled={ocupado}
                  required
                  inputProps={{ maxLength }}
                  defaultValue={datos[key] ?? ""}
                />
              ))}
            </div>
            {aviso}
            <Guardar ocupado={ocupado} />
          </form>
        )}
      </Consulta>
    </details>
  );
}
createRoot(document.getElementById("root")).render(<App />);
