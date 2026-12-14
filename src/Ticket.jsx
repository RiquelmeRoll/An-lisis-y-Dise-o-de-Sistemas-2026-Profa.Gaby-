import React, { useState } from "react";
import {
  Alert,
  Button,
  FormControlLabel,
  Switch,
  TextField,
} from "@mui/material";
import { createPortal } from "react-dom";
import "./ticket.css";

const textos = {
  nombre_negocio_ticket: ["Nombre del negocio", 120],
  direccion_ticket: ["Dirección", 200],
  telefono_ticket: ["Teléfono", 20],
  rfc_ticket: ["RFC del negocio", 13],
  mensaje_final: ["Mensaje al pie", 255],
};
const opciones = {
  incluir_precio_unitario: "Mostrar precio unitario",
  descripcion_completa: "Descripción completa",
  imprimir_datos_cliente: "Imprimir datos del cliente",
};

// Normalizar la imagen antes de enviarla. La API verifica el PNG por separado.
async function prepararLogo(file) {
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5242880)
    throw Error();
  const imagen = await createImageBitmap(file);
  try {
    const escala = Math.min(1, 384 / imagen.width, 192 / imagen.height);
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    lienzo
      .getContext("2d")
      .drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL("image/png");
  } finally {
    imagen.close();
  }
}

// La vista previa y el contenido de impresión usan exactamente la misma plantilla.
function Muestra({ d }) {
  return (
    <div
      className="ticket-papel"
      style={{
        paddingTop: 1 + d.lineas_arriba * 1.4 + "em",
        paddingBottom: 1 + d.lineas_abajo * 1.4 + "em",
      }}
    >
      {d.logo && <img src={d.logo} alt="Logotipo del negocio" />}
      <b>{d.nombre_negocio_ticket}</b>
      <div>{d.direccion_ticket}</div>
      <div>{d.telefono_ticket}</div>
      <div>{d.rfc_ticket}</div>
      <hr />
      PRUEBA · SIN VALOR COMERCIAL
      {d.imprimir_datos_cliente && <div>Cliente de ejemplo · 001</div>}
      <hr />
      <div className="ticket-renglon">
        <span>
          2 ×{" "}
          {d.descripcion_completa
            ? "Café molido tueste medio 250 g"
            : "Café molido"}
          {d.incluir_precio_unitario && " · $45.00"}
        </span>
        <span>$90.00</span>
      </div>
      <div className="ticket-renglon">
        <span>1 × Filtros{d.incluir_precio_unitario && " · $26.00"}</span>
        <span>$26.00</span>
      </div>
      <hr />
      <b className="ticket-renglon">
        <span>Total MXN</span>
        <span>$116.00</span>
      </b>
      <hr />
      <div>{d.mensaje_final}</div>
    </div>
  );
}

export function Ticket({ inicial, api, ruta }) {
  const [d, editar] = useState(inicial);
  const [ancho, ajustar] = useState(80);
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  const [imprimir, activar] = useState(false);
  function cambio(k, v) {
    editar((prev) => ({ ...prev, [k]: v }));
    avisar(null);
  }
  async function cargar(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    esperar(true);
    try {
      cambio("logo", await prepararLogo(file));
      cambio("logo_no_disponible", false);
    } catch {
      avisar(
        <Alert severity="error">
          Elige una imagen PNG o JPEG válida de hasta 5 MB.
        </Alert>,
      );
    } finally {
      esperar(false);
    }
  }
  async function guardar(e) {
    e.preventDefault();
    if (
      !window.confirm(
        "¿Aprobar la vista previa y guardar el diseño para los próximos tickets?",
      )
    )
      return;
    esperar(true);
    try {
      const { data } = await api(ruta, "PUT", {
        ...d,
        rfc_ticket: d.rfc_ticket ?? "",
        logo: d.logo_no_disponible ? undefined : d.logo,
      });
      editar(data);
      avisar(<Alert severity="success">Diseño del ticket guardado.</Alert>);
    } catch (err) {
      avisar(<Alert severity="error">{err.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  // El navegador no puede confirmar que la impresora entregó papel.
  React.useEffect(() => {
    if (!imprimir) return;
    let vigente = true;
    async function prueba() {
      try {
        const logo = document.querySelector(".ticket-impresion img");
        if (logo) await logo.decode();
        if (!vigente) return;
        window.print();
        avisar(
          <Alert severity="info">
            Comprueba la salida en la impresora. Puedes repetir la prueba sin
            guardar.
          </Alert>,
        );
      } catch {
        avisar(
          <Alert severity="error">
            No se pudo abrir la impresión. Revisa la impresora e inténtalo de
            nuevo.
          </Alert>,
        );
      } finally {
        if (vigente) activar(false);
      }
    }
    prueba();
    return () => {
      vigente = false;
    };
  }, [imprimir]);
  return (
    <section>
      <h2>Personalizar ticket</h2>
      <div className="ticket-editor">
        <form onSubmit={guardar}>
          <fieldset
            style={{ border: 0, padding: 0, minWidth: 0 }}
            disabled={ocupado}
          >
            <div className="row">
              <Button component="label" variant="outlined" disabled={ocupado}>
                Cargar logotipo
                <input
                  hidden
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={cargar}
                />
              </Button>
              {(d.logo || d.logo_no_disponible) && (
                <Button
                  onClick={() => {
                    cambio("logo", null);
                    cambio("logo_no_disponible", false);
                  }}
                >
                  Quitar logotipo
                </Button>
              )}
            </div>
            {d.logo_no_disponible && (
              <Alert severity="warning">
                El logotipo guardado no está disponible en este equipo.
              </Alert>
            )}
            <div className="fields">
              {Object.entries(textos).map(([k, [label, maxLength]]) => (
                <TextField
                  key={k}
                  size="small"
                  label={label}
                  name={k}
                  required={k === "nombre_negocio_ticket"}
                  multiline={k === "mensaje_final"}
                  value={d[k] ?? ""}
                  inputProps={{ maxLength }}
                  onChange={(e) =>
                    cambio(
                      k,
                      k === "rfc_ticket"
                        ? e.target.value.toUpperCase()
                        : e.target.value,
                    )
                  }
                />
              ))}
              {["lineas_arriba", "lineas_abajo"].map((k) => (
                <TextField
                  key={k}
                  type="number"
                  size="small"
                  label={
                    k === "lineas_arriba" ? "Líneas antes" : "Líneas después"
                  }
                  inputProps={{ min: 0, max: 10 }}
                  value={d[k]}
                  onChange={(e) =>
                    cambio(k, Math.max(0, Math.min(10, Number(e.target.value))))
                  }
                />
              ))}
            </div>
            {Object.entries(opciones).map(([k, label]) => (
              <FormControlLabel
                key={k}
                label={label}
                control={
                  <Switch
                    checked={d[k]}
                    onChange={(e) => cambio(k, e.target.checked)}
                  />
                }
              />
            ))}
            <footer>
              <Button variant="contained" type="submit" disabled={ocupado}>
                Guardar diseño
              </Button>
            </footer>
          </fieldset>
          {aviso}
        </form>
        <div className="ticket-vista">
          <h3>Vista previa</h3>
          {[58, 80].map((mm) => (
            <Button
              key={mm}
              aria-pressed={mm === ancho}
              variant={mm === ancho ? "contained" : "text"}
              onClick={() => ajustar(mm)}
            >
              {mm} mm
            </Button>
          ))}
          <div
            style={{
              width: ancho + "mm",
              maxWidth: "100%",
              margin: "16px auto",
            }}
          >
            <Muestra d={d} />
          </div>
          {Object.keys(textos).some(
            (k) => d[k]?.length > (ancho === 58 ? 28 : 40),
          ) && (
            <Alert severity="info">
              El texto largo puede ocupar más de una línea. Revisa el ancho
              antes de guardar.
            </Alert>
          )}
          <Button
            variant="outlined"
            disabled={ocupado || imprimir}
            onClick={() => activar(true)}
          >
            Imprimir prueba
          </Button>
        </div>
      </div>
      {imprimir &&
        createPortal(
          <div className="ticket-impresion" style={{ width: ancho + "mm" }}>
            <Muestra d={d} />
          </div>,
          document.body,
        )}
    </section>
  );
}
