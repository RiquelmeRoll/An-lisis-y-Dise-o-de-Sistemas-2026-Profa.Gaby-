import React, { useState } from "react";
import { Alert, Button, TextField } from "@mui/material";
const selector = {
  size: "small",
  select: true,
  SelectProps: { native: true },
  InputLabelProps: { shrink: true },
};

// CU11. Distinguir la prueba de conexión de la asignación guardada.
export function RedCajas({ api, inicial, refrescar }) {
  const [datos, actualizar] = useState(inicial);
  const [nuevo, nombrar] = useState("");
  const [grupo, agrupar] = useState(inicial.cajas[0]?.id_configuracion ?? 1);
  const [id, elegir] = useState(
    inicial.equipo?.id_caja ??
      inicial.cajas.find((c) => c.activa)?.id_caja ??
      "",
  );
  const [rol, cambiar] = useState(inicial.equipo?.rol ?? "principal");
  const [direccion, dirigir] = useState(inicial.destino ?? "");
  const [validado, validar] = useState(false);
  const [aviso, mostrar] = useState(null);
  const [ocupado, esperar] = useState(false);
  const ruta = "configuracion/red";
  const { cajas, equipo } = datos;
  const seleccion = cajas.find((c) => c.id_caja === id && c.activa);
  const local = cajas.find((c) => c.id_caja === equipo?.id_caja);
  const opciones = [...new Set(cajas.map((c) => c.id_configuracion))];
  function limpiar() {
    validar(false);
    mostrar(null);
  }
  async function ejecutar(url, method, body, mensaje) {
    esperar(true);
    limpiar();
    try {
      await api(ruta + url, method, body);
      if (url === "/probar") validar(true);
      else {
        const { data } = await api(ruta);
        actualizar(data);
        if (url.startsWith("/cajas")) {
          refrescar();
          nombrar("");
        }
      }
      mostrar(<Alert severity="success">{mensaje}</Alert>);
    } catch (e) {
      mostrar(<Alert severity="error">{e.message}</Alert>);
    } finally {
      esperar(false);
    }
  }
  function conectar(guardar) {
    if (
      guardar &&
      !window.confirm(
        "¿Asignar este equipo a " +
          seleccion.nombre_caja +
          " como caja " +
          rol +
          "? Se sustituirá la conexión anterior.",
      )
    )
      return;
    ejecutar(
      guardar ? "" : "/probar",
      guardar ? "PUT" : "POST",
      { id_caja: id, rol, direccion, confirmado: guardar },
      guardar
        ? "Conexión guardada para este equipo."
        : "Conexión y servicio de datos verificados.",
    );
  }
  function activar(c) {
    if (
      !window.confirm(
        "¿" +
          (c.activa ? "Desactivar" : "Reactivar") +
          " " +
          c.nombre_caja +
          "?",
      )
    )
      return;
    ejecutar(
      "/cajas/" + c.id_caja,
      "PUT",
      { activa: !c.activa, confirmado: true },
      "Estado actualizado.",
    );
  }
  return (
    <section>
      <h2>Administración y red de cajas</h2>
      <p>
        Este equipo ·{" "}
        {local ? local.nombre_caja + " (" + equipo.rol + ")" : "Sin asignar"}
      </p>
      {datos.simulado && (
        <Alert severity="info">
          Red de demostración. La caja 1 representa a la principal y la conexión
          es simulada.
        </Alert>
      )}
      <fieldset
        disabled={ocupado}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <h3>Conexión de este equipo</h3>
        <div className="fields">
          <TextField
            {...selector}
            label="Caja del equipo"
            value={seleccion ? id : ""}
            onChange={(e) => {
              elegir(Number(e.target.value));
              limpiar();
            }}
          >
            <option value="">Selecciona una caja</option>
            {cajas
              .filter((c) => c.activa)
              .map((c) => (
                <option key={c.id_caja} value={c.id_caja}>
                  {c.nombre_caja} · #{c.id_caja}
                </option>
              ))}
          </TextField>
          <TextField
            {...selector}
            label="Función del equipo"
            value={rol}
            onChange={(e) => {
              cambiar(e.target.value);
              limpiar();
            }}
          >
            <option value="principal">Principal</option>
            <option value="adicional">Adicional</option>
          </TextField>
          {rol === "adicional" && (
            <TextField
              size="small"
              label="Dirección de la principal"
              value={direccion}
              onChange={(e) => {
                dirigir(e.target.value);
                limpiar();
              }}
              helperText={
                datos.destino
                  ? "Usa la dirección autorizada para esta tienda."
                  : "Falta configurar la dirección en el servidor."
              }
            />
          )}
        </div>
        <div className="row">
          <Button
            variant="outlined"
            disabled={!seleccion || ocupado}
            onClick={() => conectar(false)}
          >
            Probar conexión
          </Button>
          <Button
            variant="contained"
            disabled={!seleccion || ocupado || !validado}
            onClick={() => conectar(true)}
          >
            Guardar conexión
          </Button>
        </div>
        {aviso}
        <h3>Cajas de la tienda</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Caja</th>
                <th>Configuración compartida</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {cajas.map((c) => (
                <tr key={c.id_caja}>
                  <td>{c.nombre_caja}</td>
                  <td>#{c.id_configuracion}</td>
                  <td>{c.activa ? "Activa" : "Inactiva"}</td>
                  <td>
                    <Button
                      disabled={ocupado || c.id_caja === local?.id_caja}
                      onClick={() => activar(c)}
                    >
                      {c.activa ? "Desactivar" : "Reactivar"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Registrar caja</h3>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(
              "/cajas",
              "POST",
              { nombre_caja: nuevo, id_configuracion: grupo },
              "Caja registrada.",
            );
          }}
        >
          <TextField
            size="small"
            required
            label="Nombre de la nueva caja"
            value={nuevo}
            inputProps={{ maxLength: 50 }}
            onChange={(e) => nombrar(e.target.value)}
          />
          <TextField
            {...selector}
            label="Compartir reglas con"
            value={grupo}
            onChange={(e) => agrupar(Number(e.target.value))}
          >
            {(opciones.length ? opciones : [1]).map((g) => (
              <option key={g} value={g}>
                Configuración #{g}
              </option>
            ))}
          </TextField>
          <Button
            type="submit"
            variant="contained"
            disabled={ocupado || !nuevo.trim()}
          >
            Registrar caja
          </Button>
        </form>
      </fieldset>
    </section>
  );
}
