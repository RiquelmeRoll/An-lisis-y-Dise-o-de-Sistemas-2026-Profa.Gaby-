import { ErrorNegocio } from './errores.js';

// RN11 / RNF4 / RNF21. La sesión real la pone el módulo de acceso en req.usuario.
// Roles del documento MCC/MR: ADMINISTRADOR, EMPLEADO_CONFIANZA, EMPLEADO.
export const ROLES = Object.freeze({
  ADMINISTRADOR: 'ADMINISTRADOR',
  EMPLEADO_CONFIANZA: 'EMPLEADO_CONFIANZA',
  EMPLEADO: 'EMPLEADO',
});

export function exigirSesion(req, _res, next) {
  if (!req.usuario?.id || !Object.values(ROLES).includes(req.usuario.rol)) {
    return next(new ErrorNegocio('Sesión no válida', { status: 401, codigo: 'SIN_SESION' }));
  }
  return next();
}

export function exigirRol(...roles) {
  return (req, _res, next) => {
    if (!roles.includes(req.usuario?.rol)) {
      return next(new ErrorNegocio('Acceso denegado', { status: 403, codigo: 'ACCESO_DENEGADO' }));
    }
    return next();
  };
}

export const esAdministrador = (usuario) => usuario?.rol === ROLES.ADMINISTRADOR;
