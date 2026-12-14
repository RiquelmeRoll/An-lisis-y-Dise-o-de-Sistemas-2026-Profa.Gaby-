import { Router } from 'express';
import { exigirRol, exigirSesion, ROLES } from '../../comun/autorizacion.js';
import { ErrorNegocio } from '../../comun/errores.js';
import * as servicio from './corte.service.js';
import * as repo from './corte.repository.js';

export const rutasCorte = Router();
rutasCorte.use(exigirSesion);

const asyncRuta = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// MCC-CU01 / RF5
rutasCorte.post('/turnos', asyncRuta(async (req, res) => {
  res.status(201).json(await servicio.abrirTurno(req.usuario, req.body));
}));

// MCC-CU02 / RF1-RF8
rutasCorte.get('/turnos/actual', asyncRuta(async (req, res) => {
  res.json(await servicio.consultarCorteActual(req.usuario));
}));

// MCC-CU05: validación sin revelar efectivo esperado en modo con ajuste (RN22)
rutasCorte.post('/turnos/:id/validacion-cierre', asyncRuta(async (req, res) => {
  res.json(await servicio.validacionCierre(req.usuario, Number(req.params.id)));
}));

rutasCorte.post('/turnos/:id/cierre', asyncRuta(async (req, res) => {
  const corte = await servicio.cerrarTurno(
    req.usuario, Number(req.params.id), req.body, req.get('Idempotency-Key'));
  res.status(201).json({
    mensaje: 'Turno cerrado correctamente y corte de caja guardado en histórico.',
    corte,
  });
}));

// MCC-CU03 / RF3: empleado de confianza y administrador
rutasCorte.get('/dia',
  exigirRol(ROLES.EMPLEADO_CONFIANZA, ROLES.ADMINISTRADOR),
  asyncRuta(async (req, res) => {
    const fecha = req.query.fecha ?? new Date().toISOString().slice(0, 10);
    res.json(await servicio.consultarCorteDia(req.usuario, fecha));
  }));

// MCC-CU06 / RF11-RF12: solo administrador guarda
rutasCorte.get('/configuracion',
  exigirRol(ROLES.ADMINISTRADOR),
  asyncRuta(async (_req, res) => res.json(await repo.obtenerConfiguracion())));
rutasCorte.put('/configuracion',
  exigirRol(ROLES.ADMINISTRADOR),
  asyncRuta(async (req, res) => res.json(await servicio.guardarConfiguracion(req.usuario, req.body))));

// MCC-CU08 / RF14: empleado solo ve los suyos
rutasCorte.get('/cortes', asyncRuta(async (req, res) => {
  const hoy = new Date().toISOString().slice(0, 10);
  const filtro_empleado = req.usuario.rol === ROLES.EMPLEADO
    ? req.usuario.id
    : (req.query.filtro_empleado ? Number(req.query.filtro_empleado) : null);
  const lista_cortes = await repo.listarCortes({
    fecha_desde: req.query.fecha_desde ?? hoy,
    fecha_hasta: req.query.fecha_hasta ?? hoy,
    filtro_caja: req.query.filtro_caja ? Number(req.query.filtro_caja) : null,
    filtro_empleado,
  });
  res.json({ lista_cortes, mensaje: lista_cortes.length ? null : 'No hay cortes para los filtros seleccionados' });
}));

// MCC-CU04 / RF15: comprobante en texto listo para PDF o impresora térmica.
// El adaptador ESC/POS consume este mismo contenido; no recalcula importes.
rutasCorte.get('/cortes/:id/comprobante', asyncRuta(async (req, res) => {
  const corte = await repo.obtenerCorte(Number(req.params.id));
  if (!corte) throw new ErrorNegocio('Corte de caja no encontrado', { status: 404 });
  if (req.usuario.rol === ROLES.EMPLEADO && corte.empleado_id !== req.usuario.id) {
    throw new ErrorNegocio('Acceso denegado', { status: 403, codigo: 'ACCESO_DENEGADO' });
  }
  const formato_salida = String(req.query.formato_salida ?? 'PDF').toUpperCase();
  if (!['PDF', 'IMPRESORA'].includes(formato_salida)) throw new ErrorNegocio('formato_salida debe ser PDF o IMPRESORA');
  res.json({ formato_salida, corte });
}));
