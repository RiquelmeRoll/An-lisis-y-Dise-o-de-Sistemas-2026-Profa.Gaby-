import React, { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Switch,
  TextField,
} from "@mui/material";
import { calcular, centavos, dinero, direcciones, unidades } from "./cobros.js";

const selector = {
  select: true,
  SelectProps: { native: true },
  size: "small",
  InputLabelProps: { shrink: true },
};

// La relación configuracion_caja permite que dos cajas compartan reglas, no saldo.
export function ControlCaja({ cajas, api, Consulta, setModo }) {
  const [id, seleccionar] = useState(cajas[0]?.id_caja);
  if (!cajas.length)
    return <Alert severity="info">No hay cajas activas configuradas.</Alert>;
  const caja = cajas.find((c) => c.id_caja === id);
  const grupo = cajas.filter(
    (c) => c.id_configuracion === caja.id_configuracion,
  );
  const ruta = "configuracion/cajas/" + id;
  return (
    <section>
      <div className="row">
        <h2>Control de caja</h2>
        <TextField
          {...selector}
          label="Caja"
          value={id}
          onChange={(e) => seleccionar(Number(e.target.value))}
        >
          {cajas.map((c) => (
            <option key={c.id_caja} value={c.id_caja}>
              {c.nombre_caja}
            </option>
          ))}
        </TextField>
      </div>
      <p>
        Estas reglas se aplican a {grupo.map((c) => c.nombre_caja).join(", ")}.
      </p>
      <Consulta key={id} ruta={ruta} setModo={setModo}>
        {(datos) => <Politica inicial={datos} ruta={ruta} api={api} />}
      </Consulta>
    </section>
  );
}
function Politica({ inicial, ruta, api }) {
  const [estado, mostrar] = useState(inicial);
  const [accion, accionar] = useState(inicial.accion);
  const [monto, limitar] = useState(inicial.monto ?? "");
  const [mensaje, escribir] = useState(inicial.mensaje);
  const [activo, activar] = useState(!!inicial.redondeo);
  const [regla, editar] = useState(
    inicial.redondeo ?? {
      direccion: "cercano",
      unidad: 50,
      medios: inicial.pagos
        .filter((p) => p.nombre === "EFECTIVO")
        .map((p) => p.id_forma_pago),
    },
  );
  const [aviso, avisar] = useState(null);
  const [ocupado, esperar] = useState(false);
  const ejemplos = [1232, 1278].map((n) =>
    calcular(n, activo ? regla : null, regla.medios[0]),
  );
  const medios = inicial.pagos.filter((p) =>
    regla.medios.includes(p.id_forma_pago),
  );
  async function guardar(e) {
    e.preventDefault();
    const bloqueo = accion === "bloquear";
    if (accion !== "desactivado" && !(centavos(monto) > 0))
      return avisar(
        <Alert severity="error">El límite debe ser positivo.</Alert>,
      );
    if (activo && !medios.length)
      return avisar(
        <Alert severity="error">Elige al menos una forma de pago.</Alert>,
      );
    const resumen = [];
    if (bloqueo)
      resumen.push("Bloquear nuevas ventas desde $" + monto + " de efectivo.");
    if (activo)
      resumen.push(
        "Redondear en " +
          medios.map((p) => p.nombre).join(", ") +
          ": " +
          ejemplos.map((x) => "$" + x.original + " → $" + x.total).join(" y ") +
          ".",
      );
    if (
      resumen.length &&
      !window.confirm(resumen.join("\n") + "\n¿Confirmas estas reglas?")
    )
      return;
    esperar(true);
    try {
      const { data } = await api(ruta, "PUT", {
        accion,
        monto,
        mensaje,
        redondeo: activo ? regla : null,
        confirmado: true,
      });
      mostrar(data);
      avisar(<Alert severity="success">Reglas de caja guardadas.</Alert>);
    } catch (err) {
      avisar(<Alert severity="error">{err.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  async function refrescar() {
    esperar(true);
    try {
      mostrar((await api(ruta)).data);
      avisar(null);
    } catch (err) {
      avisar(<Alert severity="error">{err.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  return (
    <>
      <div className="row">
        <strong>
          Efectivo actual ·{" "}
          {estado.saldo === null ? "Sin saldo verificable" : "$" + estado.saldo}
        </strong>
        <Button disabled={ocupado} onClick={refrescar}>
          Actualizar saldo
        </Button>
      </div>
      <Alert
        severity={
          estado.venta_permitida === false
            ? "error"
            : estado.alerta === false
              ? "success"
              : "warning"
        }
      >
        {estado.venta_permitida === false ? "Ventas bloqueadas. " : ""}
        {estado.aviso ??
          (estado.accion === "desactivado"
            ? "Límite desactivado."
            : "Efectivo por debajo del límite.")}
      </Alert>
      <form onSubmit={guardar} onChange={() => avisar(null)}>
        <fieldset
          disabled={ocupado}
          style={{ border: 0, padding: 0, minWidth: 0 }}
        >
          <h3>Límite de efectivo</h3>
          <div className="fields">
            <TextField
              {...selector}
              name="accion"
              label="Al alcanzar el límite"
              value={accion}
              onChange={(e) => accionar(e.target.value)}
            >
              <option value="desactivado">Sin límite</option>
              <option value="alertar">Solo alertar</option>
              <option value="bloquear">Alertar y bloquear ventas</option>
            </TextField>
            {accion !== "desactivado" && (
              <>
                <TextField
                  size="small"
                  type="number"
                  required
                  name="monto"
                  label="Límite en pesos"
                  value={monto}
                  onChange={(e) => limitar(e.target.value)}
                  inputProps={{ min: 0.01, max: 99999999.99, step: 0.01 }}
                />
                <TextField
                  size="small"
                  label="Mensaje de alerta"
                  value={mensaje}
                  onChange={(e) => escribir(e.target.value)}
                  inputProps={{ maxLength: 255 }}
                  placeholder="Se alcanzó el límite de efectivo. Registra un retiro."
                />
              </>
            )}
          </div>
          <h3>Redondeo de cobros</h3>
          <FormControlLabel
            label="Activar redondeo"
            control={
              <Switch
                checked={activo}
                onChange={(e) => activar(e.target.checked)}
              />
            }
          />
          {activo && (
            <>
              <div className="fields" style={{ marginTop: 14 }}>
                <TextField
                  {...selector}
                  label="Dirección"
                  value={regla.direccion}
                  onChange={(e) =>
                    editar({ ...regla, direccion: e.target.value })
                  }
                >
                  {Object.entries(direcciones).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </TextField>
                <TextField
                  {...selector}
                  label="Incremento"
                  value={regla.unidad}
                  onChange={(e) =>
                    editar({ ...regla, unidad: Number(e.target.value) })
                  }
                >
                  {unidades.map((u) => (
                    <option key={u} value={u}>
                      ${dinero(u)}
                    </option>
                  ))}
                </TextField>
              </div>
              <p>Aplicar a estos medios cuando estén habilitados</p>
              {inicial.pagos.map(({ id_forma_pago: id, nombre }) => (
                <FormControlLabel
                  key={id}
                  label={nombre}
                  control={
                    <Checkbox
                      checked={regla.medios.includes(id)}
                      onChange={(e) =>
                        editar({
                          ...regla,
                          medios: e.target.checked
                            ? [...regla.medios, id]
                            : regla.medios.filter((x) => x !== id),
                        })
                      }
                    />
                  }
                />
              ))}
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Importe original</th>
                      <th>Ajuste</th>
                      <th>Total a cobrar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ejemplos.map((x) => (
                      <tr key={x.original}>
                        <td>${x.original}</td>
                        <td>{x.ajuste}</td>
                        <td>${x.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {aviso}
          <footer>
            <Button variant="contained" type="submit" disabled={ocupado}>
              Guardar reglas de caja
            </Button>
          </footer>
        </fieldset>
      </form>
    </>
  );
}
