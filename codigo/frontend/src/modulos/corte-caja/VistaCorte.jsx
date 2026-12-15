import { useEffect, useState } from 'react';

const api = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
const encabezadosDev = {
  'Content-Type': 'application/json',
  // Solo desarrollo local. En producción manda la sesión del módulo de acceso.
  'x-usuario-id': import.meta.env.VITE_USUARIO_ID ?? '1',
  'x-usuario-rol': import.meta.env.VITE_USUARIO_ROL ?? 'ADMINISTRADOR',
};

// MCC-CU02 + MCC-CU05. El efectivo esperado no se pide ni se muestra
// antes del conteo en modo con ajuste (RN22, corte a ciegas).
export default function VistaCorte() {
  const [corte, setCorte] = useState(null);
  const [validacion, setValidacion] = useState(null);
  const [efectivo_contado, setEfectivoContado] = useState('');
  const [total_terminal, setTotalTerminal] = useState('0.00');
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    fetch(`${api}/corte-caja/turnos/actual`, { headers: encabezadosDev })
      .then((r) => r.json()).then(setCorte).catch(() => setMensaje('No se pudo consultar el corte de caja'));
  }, []);

  async function solicitarCierre() {
    const respuesta = await fetch(
      `${api}/corte-caja/turnos/${corte.turno_id}/validacion-cierre`,
      { method: 'POST', headers: encabezadosDev, body: '{}' });
    const datos = await respuesta.json();
    setValidacion(datos);
    setMensaje(datos.mensaje ?? datos.error?.mensaje ?? '');
  }

  async function confirmarCierre() {
    const respuesta = await fetch(`${api}/corte-caja/turnos/${corte.turno_id}/cierre`, {
      method: 'POST',
      headers: { ...encabezadosDev, 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ efectivo_contado, total_terminal }),
    });
    const datos = await respuesta.json();
    setMensaje(datos.mensaje ?? datos.error?.mensaje ?? '');
    if (datos.corte) setCorte((actual) => ({ ...actual, ...datos.corte }));
  }

  if (!corte) return <p>{mensaje || 'Consultando corte de caja…'}</p>;
  return (
    <section>
      <header style={{ display: 'flex', justifyContent: 'space-between' }}>
        <h2>Corte de caja</h2>
        <button type="button" onClick={solicitarCierre}>Cerrar turno</button>
      </header>
      <dl>
        <dt>Ventas totales</dt><dd>${corte.ventas_totales}</dd>
        {corte.ganancia && <><dt>Ganancia</dt><dd>${corte.ganancia}</dd></>}
        <dt>Fondo inicial</dt><dd>${corte.fondo_inicial}</dd>
        <dt>Ventas en efectivo</dt><dd>${corte.ventas_efectivo}</dd>
        <dt>Abonos en efectivo</dt><dd>${corte.abonos_efectivo}</dd>
        <dt>Entradas</dt><dd>${corte.entradas}</dd>
        <dt>Salidas</dt><dd>${corte.salidas}</dd>
        <dt>Devoluciones en efectivo</dt><dd>${corte.devoluciones_efectivo}</dd>
      </dl>
      {validacion && validacion.recibos_pendientes === 0 && (
        <form onSubmit={(e) => { e.preventDefault(); confirmarCierre(); }}>
          {validacion.modo_cierre === 'CON_AJUSTE' && (
            <label>¿Cuánto efectivo hay en caja?
              <input inputMode="decimal" required value={efectivo_contado}
                onChange={(e) => setEfectivoContado(e.target.value)} />
            </label>
          )}
          <label>Total del cierre de lote de terminal bancaria
            <input inputMode="decimal" required value={total_terminal}
              onChange={(e) => setTotalTerminal(e.target.value)} />
          </label>
          <button type="submit">Confirmar cierre</button>
        </form>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
    </section>
  );
}
