import React, { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
  Switch,
  TextField,
} from "@mui/material";

// CU8. Descargar el mismo corte que revisó el administrador.
export function Exportar({ api }) {
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  const [c, preparar] = useState(null);
  async function consultar() {
    esperar(true);
    avisar(null);
    try {
      const { data } = await api("clientes/exportar");
      if (data.cantidad) preparar(data);
      else avisar(<Alert severity="info">Sin registros para exportar.</Alert>);
    } catch (e) {
      avisar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  async function guardar() {
    esperar(true);
    avisar(null);
    let salida;
    try {
      // El gesto de confirmación permite abrir el selector nativo aun con red lenta.
      preparar(null);
      const archivo = new Blob([c.csv], { type: "text/csv;charset=utf-8" });
      if (window.showSaveFilePicker) {
        const destino = await window.showSaveFilePicker({
          suggestedName: c.nombre,
        });
        salida = await destino.createWritable();
        await salida.write(archivo);
        await salida.close();
        avisar(
          <Alert severity="success">
            {c.cantidad} registros en {destino.name}
          </Alert>,
        );
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(archivo);
        a.download = c.nombre;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        avisar(
          <Alert severity="info">
            Descarga solicitada · {c.cantidad} registros · {c.nombre}
          </Alert>,
        );
      }
    } catch (e) {
      if (salida) await salida.abort().catch(() => {});
      avisar(
        <Alert severity="warning">
          {e.name === "AbortError"
            ? "Exportación cancelada."
            : "No se pudo exportar. Intenta de nuevo."}
        </Alert>,
      );
    } finally {
      esperar(false);
    }
  }
  return (
    <div style={{ marginTop: 16, overflowWrap: "anywhere" }}>
      <Button disabled={ocupado} onClick={consultar} variant="outlined">
        Exportar CSV
      </Button>
      <Dialog open={!!c} onClose={() => preparar(null)}>
        <DialogTitle>Exportar el directorio activo completo</DialogTitle>
        {c && (
          <DialogContent>
            <strong>
              {c.cantidad} clientes ·{" "}
              {new Date(c.corte).toLocaleString("es-MX")}
            </strong>
            <p>{c.campos.join(", ")}</p>Confirma la descarga de estos datos
            personales en el destino que elijas o en Descargas.
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => preparar(null)}>Cancelar</Button>
          <Button variant="contained" onClick={guardar}>
            Confirmar descarga
          </Button>
        </DialogActions>
      </Dialog>
      {aviso}
    </div>
  );
}

// La API conserva el saldo y valida el límite nuevamente al guardar.
export function Credito({ api, id, inicial }) {
  const [datos, actualizar] = useState(inicial);
  const [activo, autorizar] = useState(datos.tiene_credito_autorizado);
  const [limite, cambiar] = useState(datos.limite_credito);
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  async function guardar(e) {
    e.preventDefault();
    esperar(true);
    try {
      const { data } = await api("clientes/" + id + "/credito", "PUT", {
        tiene_credito_autorizado: activo,
        limite_credito: limite,
      });
      actualizar(data);
      cambiar(data.limite_credito);
      avisar(<Alert severity="success">Crédito actualizado</Alert>);
    } catch (e) {
      avisar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <details open>
      <summary>Crédito del cliente</summary>
      <div className="row">
        <span>Saldo pendiente · ${datos.saldo_actual}</span>
        <strong>Disponible · ${datos.disponible}</strong>
      </div>
      {datos.fecha_ultimo_pago && (
        <p>Último pago · {datos.fecha_ultimo_pago}</p>
      )}
      <form onSubmit={guardar} onChange={() => avisar(null)}>
        <div className="row">
          <FormControlLabel
            label="Crédito autorizado"
            control={
              <Switch
                disabled={ocupado}
                checked={activo}
                onChange={(e) => autorizar(e.target.checked)}
              />
            }
          />
          {activo && (
            <TextField
              name="limite_credito"
              disabled={ocupado}
              size="small"
              label="Límite de crédito"
              type="number"
              required
              inputProps={{ step: 0.01, min: 0.01, max: 99999999.99 }}
              value={limite}
              onChange={(e) => cambiar(e.target.value)}
            />
          )}
          <Button type="submit" disabled={ocupado} variant="outlined">
            Guardar crédito
          </Button>
        </div>
        {aviso}
      </form>
    </details>
  );
}

// CU5. El periodo se aplica solo a los tickets del cliente elegido.
export function Historial({ compras, id, api }) {
  const [detalle, mostrar] = useState(null);
  const [error, avisar] = useState("");
  const [ocupado, esperar] = useState(false);
  async function abrir(folio) {
    esperar(true);
    avisar("");
    try {
      mostrar((await api("clientes/" + id + "/compras/" + folio)).data);
    } catch (e) {
      avisar(e.message);
    } finally {
      esperar(false);
    }
  }
  const [mes, filtrar] = useState("");
  const filas = compras.filter((v) => v.fecha_hora_pago.startsWith(mes));
  return (
    <>
      <div className="row">
        <TextField
          type="month"
          label="Mes de pago"
          size="small"
          InputLabelProps={{ shrink: true }}
          value={mes}
          onChange={(e) => filtrar(e.target.value)}
        />
        <Button onClick={() => filtrar("")}>Todos los meses</Button>
      </div>
      {filas.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Fecha de pago</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((v) => (
                <tr key={v.folio}>
                  <td>
                    <Button disabled={ocupado} onClick={() => abrir(v.folio)}>
                      {v.folio}
                    </Button>
                  </td>
                  <td>{v.fecha_hora_pago}</td>
                  <td>${v.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Sin compras cobradas en este periodo.</p>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {detalle && (
        <Dialog open fullWidth maxWidth="md" onClose={() => mostrar(null)}>
          <DialogTitle>Ticket {detalle.folio}</DialogTitle>
          <DialogContent>
            <div className="row">
              <span>Pagado el {detalle.fecha_hora_pago}</span>
              <strong>Total · ${detalle.total}</strong>
            </div>
            {detalle.conceptos.length ? (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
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
                    {detalle.conceptos.map((p, i) => (
                      <tr key={i}>
                        <td>{p.descripcion}</td>
                        <td>{p.cantidad}</td>
                        <td>${p.precio_unitario}</td>
                        <td>{p.tasa_iva}%</td>
                        <td>${p.importe}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Alert severity="info">
                Este ticket no tiene productos registrados.
              </Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => mostrar(null)}>Cerrar ticket</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}

// CU3. Conservar cambios independientes y pedir una elección cuando dos
// personas cambiaron el mismo campo. Aplicar solo prepara el borrador.
export function RevisarCambios({
  original,
  actual,
  borrador,
  campos,
  cancelar,
  aplicar,
}) {
  const [preferencias, cambiar] = useState({});
  const fusion = { ...borrador };
  const filas = [];
  for (const [k, nombre] of Object.entries(campos)) {
    const antes = original[k] ?? "",
      ahora = actual[k] ?? "",
      local = borrador[k].trim();
    if (antes === ahora || local === ahora) continue;
    const ambos = antes !== local;
    if (preferencias[k] !== "local") fusion[k] = ahora;
    filas.push({ k, nombre, ahora, local, ambos });
  }
  return (
    <Dialog open fullWidth maxWidth="md" onClose={cancelar}>
      <DialogTitle>Otra persona modificó esta ficha</DialogTitle>
      <DialogContent>
        <p>
          Se conservarán tus cambios en los demás campos. Si ambos editaron el
          mismo dato, elige qué valor usar.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Campo</th>
                <th>Guardado</th>
                <th>Tu borrador</th>
                <th>Conservar</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ k, nombre, ahora, local, ambos }) => (
                <tr key={k}>
                  <td>{nombre}</td>
                  <td>{ahora || "Vacío"}</td>
                  <td>{local || "Vacío"}</td>
                  <td>
                    {ambos ? (
                      <select
                        aria-label={"Conservar " + nombre}
                        value={preferencias[k] ?? ""}
                        onChange={(e) =>
                          cambiar({ ...preferencias, [k]: e.target.value })
                        }
                      >
                        <option value="">Elige un valor</option>
                        <option value="actual">Guardado</option>
                        <option value="local">Mi borrador</option>
                      </select>
                    ) : (
                      "Guardado"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={cancelar}>Volver al borrador</Button>
        <Button
          variant="contained"
          disabled={filas.some((f) => f.ambos && !preferencias[f.k])}
          onClick={() => aplicar(fusion)}
        >
          Revisar ficha
        </Button>
      </DialogActions>
    </Dialog>
  );
}
