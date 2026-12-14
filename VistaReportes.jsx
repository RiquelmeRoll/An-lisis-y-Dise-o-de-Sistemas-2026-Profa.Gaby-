import { useEffect, useState } from 'react';

const api = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
const encabezadosDev = {
  'x-usuario-id': import.meta.env.VITE_USUARIO_ID ?? '1',
  'x-usuario-rol': import.meta.env.VITE_USUARIO_ROL ?? 'ADMINISTRADOR',
};

// MR-CU09 + MR-CU10 + MR-CU11. Abre en semana actual y todas las cajas (RF18/RF19).
export default function VistaReportes() {
  const [periodo, setPeriodo] = useState('SEMANA_ACTUAL');
  const [reporte, setReporte] = useState(null);
  const [clientes, setClientes] = useState(null);

  useEffect(() => {
    const consulta = `?periodo=${periodo}&caja_filtro=TODAS`;
    fetch(`${api}/reportes/ventas${consulta}`, { headers: encabezadosDev })
      .then((r) => r.json()).then(setReporte);
    fetch(`${api}/reportes/ventas-por-cliente${consulta}`, { headers: encabezadosDev })
      .then((r) => r.json()).then(setClientes);
  }, [periodo]);

  async function exportar(formato_export) {
    const respuesta = await fetch(`${api}/reportes/ventas-por-cliente/exportacion`, {
      method: 'POST',
      headers: { ...encabezadosDev, 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodo, caja_filtro: 'TODAS', formato_export }),
    });
    if (!respuesta.ok) return;
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `abarrotec_ventas_por_cliente.${formato_export.toLowerCase()}`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section>
      <h2>Reporte de ventas</h2>
      <label>Periodo
        <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          {['DIARIO','SEMANA_ACTUAL','QUINCENAL','MES_ACTUAL','MES_ANTERIOR',
            'BIMESTRAL','SEMESTRAL','ANUAL'].map((p) => <option key={p}>{p}</option>)}
        </select>
      </label>
      {reporte?.hay_ventas ? (
        <dl>
          <dt>Ventas totales</dt><dd>${reporte.ventas_totales}</dd>
          {reporte.ganancia && <><dt>Ganancia</dt><dd>${reporte.ganancia}</dd></>}
          <dt>Número de ventas</dt><dd>{reporte.num_ventas}</dd>
          <dt>Recibo promedio</dt><dd>${reporte.recibo_promedio}</dd>
        </dl>
      ) : <p>{reporte?.mensaje ?? 'Consultando…'}</p>}

      <h3>Ventas por cliente</h3>
      {clientes?.hay_clientes ? (
        <>
          <table>
            <thead><tr><th>Folio</th><th>Nombre</th><th>Ventas</th><th>Acumulado</th></tr></thead>
            <tbody>
              {clientes.clientes.map((c) => (
                <tr key={c.folio}><td>{c.folio}</td><td>{c.nombre}</td>
                  <td>{c.numero_ventas}</td><td>${c.acumulado_ventas}</td></tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={() => exportar('XLSX')}>Exportar Excel</button>
          <button type="button" onClick={() => exportar('CSV')}>Exportar CSV</button>
        </>
      ) : <p>{clientes?.mensaje ?? 'Consultando…'}</p>}
    </section>
  );
}
