import { Router } from 'express';
import { exigirRol, exigirSesion, ROLES } from '../../comun/autorizacion.js';
import * as servicio from './reportes.service.js';
import * as repo from './reportes.repository.js';

export const rutasReportes = Router();
rutasReportes.use(exigirSesion);

const asyncRuta = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const consulta = (req) => ({
  periodo: req.query.periodo ?? req.body?.periodo ?? 'SEMANA_ACTUAL',
  fecha_desde: req.query.fecha_desde ?? req.body?.fecha_desde,
  fecha_hasta: req.query.fecha_hasta ?? req.body?.fecha_hasta,
  caja_filtro: req.query.caja_filtro ?? req.body?.caja_filtro ?? 'TODAS',
  orden: req.query.orden ?? req.body?.orden,
  formato_export: req.body?.formato_export ?? req.query.formato_export,
});

// RN11: empleado no entra; el intento queda en bitácora.
rutasReportes.use(asyncRuta(async (req, _res, next) => {
  if (req.usuario.rol === ROLES.EMPLEADO) {
    await repo.registrarAccesoDenegado(req.usuario.id, `Intento de acceso a reportes: ${req.method} ${req.path}`);
  }
  next();
}));

// MR-CU09
rutasReportes.get('/ventas',
  exigirRol(ROLES.EMPLEADO_CONFIANZA, ROLES.ADMINISTRADOR),
  asyncRuta(async (req, res) => res.json(await servicio.consultarReporteVentas(req.usuario, consulta(req)))));

// MR-CU10
rutasReportes.get('/ventas-por-cliente',
  exigirRol(ROLES.EMPLEADO_CONFIANZA, ROLES.ADMINISTRADOR),
  asyncRuta(async (req, res) => res.json(await servicio.consultarVentasPorCliente(req.usuario, consulta(req)))));

// MR-CU11: solo administrador exporta datos de clientes (RN12)
rutasReportes.post('/ventas-por-cliente/exportacion',
  exigirRol(ROLES.ADMINISTRADOR),
  asyncRuta(async (req, res) => {
    const archivo = await servicio.exportarVentasPorCliente(req.usuario, consulta(req));
    res.setHeader('Content-Type', archivo.tipo_contenido);
    res.setHeader('Content-Disposition', `attachment; filename="${archivo.nombre_archivo}"`);
    res.setHeader('X-Registros-Exportados', String(archivo.registros_exportados));
    res.send(archivo.contenido);
  }));
