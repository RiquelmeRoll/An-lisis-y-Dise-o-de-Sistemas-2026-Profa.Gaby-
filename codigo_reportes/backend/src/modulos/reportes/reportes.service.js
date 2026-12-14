import ExcelJS from 'exceljs';
import { esAdministrador } from '../../comun/autorizacion.js';
import {
  nombreArchivoExportacion, reciboPromedio, resolverPeriodo, validarExportacion,
} from './reglasReportes.js';
import * as repo from './reportes.repository.js';

const dinero = (valor) => Number(valor ?? 0).toFixed(2);

export async function consultarReporteVentas(usuario, consulta) {
  // MR-CU09 / RF16-RF22. Ganancia solo para administrador (RN11).
  const rango = resolverPeriodo(consulta);
  const filtros = { ...rango, caja_filtro: consulta.caja_filtro ?? 'TODAS' };
  const [resumen, serie_ventas, ventas_empleado, ventas_departamento, ventas_forma_pago] =
    await Promise.all([
      repo.resumenVentas(filtros),
      repo.serieVentas(filtros),
      repo.ventasPorEmpleado(filtros),
      repo.ventasPorDepartamento(filtros),
      repo.ventasPorFormaPago(filtros),
    ]);
  const ventas_totales = dinero(Number(resumen.ventas_brutas) - Number(resumen.devoluciones_ventas));
  const num_ventas = Number(resumen.num_ventas);
  const salida = {
    ...rango,
    caja_filtro: filtros.caja_filtro,
    ventas_totales,
    num_ventas,
    recibo_promedio: reciboPromedio({ ventas_totales, num_ventas }),
    hay_ventas: num_ventas > 0,
    mensaje: num_ventas > 0 ? null : 'No hubo ventas para el periodo seleccionado',
    serie_ventas,
    ventas_empleado,
    ventas_departamento: ventas_departamento.map((fila) => ({
      departamento: fila.departamento,
      ventas: dinero(fila.ventas),
      porcentaje_total: Number(ventas_totales) > 0
        ? (100 * Number(fila.ventas) / Number(ventas_totales)).toFixed(2)
        : '0.00',
      ...(esAdministrador(usuario) ? { ganancia: dinero(fila.ganancia) } : {}),
    })),
    ventas_forma_pago,
  };
  if (esAdministrador(usuario)) salida.ganancia = dinero(resumen.ganancia);
  return salida;
}

export async function consultarVentasPorCliente(usuario, consulta) {
  // MR-CU10 / RF17 / RF20 / RF23.
  const rango = resolverPeriodo(consulta);
  const clientes = await repo.ventasPorCliente({
    ...rango, caja_filtro: consulta.caja_filtro ?? 'TODAS', orden: consulta.orden,
  });
  return {
    ...rango,
    hay_clientes: clientes.length > 0,
    mensaje: clientes.length ? null : 'Aún no hay clientes',
    clientes: clientes.map((cliente) => {
      const salida = {
        folio: cliente.folio,
        nombre: cliente.nombre,
        numero_ventas: Number(cliente.numero_ventas),
        acumulado_ventas: dinero(cliente.acumulado_ventas),
      };
      if (esAdministrador(usuario)) salida.acumulado_ganancias = dinero(cliente.acumulado_ganancias);
      return salida;
    }),
  };
}

function escaparCsv(valor) {
  const texto = String(valor ?? '');
  return /[",\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

export async function exportarVentasPorCliente(usuario, consulta) {
  // MR-CU11 / RF21 / RF24 / RN12. La ruta ya exigió ADMINISTRADOR.
  const reporte = await consultarVentasPorCliente(usuario, consulta);
  const formato_export = validarExportacion({
    formato_export: consulta.formato_export ?? 'CSV',
    hay_clientes: reporte.hay_clientes,
  });
  const nombre_archivo = nombreArchivoExportacion();
  const encabezado = ['folio', 'nombre', 'numero_ventas', 'acumulado_ventas', 'acumulado_ganancias'];
  const filas = reporte.clientes.map((c) => encabezado.map((columna) => c[columna] ?? ''));

  let contenido;
  let tipo_contenido;
  let extension;
  if (formato_export === 'CSV') {
    // CSV UTF-8 con BOM para Excel; importes numéricos como texto decimal exacto.
    contenido = '\uFEFF' + [encabezado, ...filas]
      .map((fila) => fila.map(escaparCsv).join(',')).join('\r\n');
    tipo_contenido = 'text/csv; charset=utf-8';
    extension = 'csv';
  } else {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('Ventas por cliente');
    hoja.addRow(encabezado);
    for (const fila of filas) {
      hoja.addRow([fila[0], fila[1], Number(fila[2]), Number(fila[3]), Number(fila[4] || 0)]);
    }
    hoja.getColumn(4).numFmt = '#,##0.00';
    hoja.getColumn(5).numFmt = '#,##0.00';
    contenido = Buffer.from(await libro.xlsx.writeBuffer());
    tipo_contenido = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    extension = 'xlsx';
  }
  const registros_exportados = filas.length;
  await repo.registrarExportacion({
    usuario_id: usuario.id, formato_export, registros_exportados, nombre_archivo,
  });
  return {
    nombre_archivo: `${nombre_archivo}.${extension}`,
    formato_export,
    registros_exportados,
    contenido,
    tipo_contenido,
  };
}
