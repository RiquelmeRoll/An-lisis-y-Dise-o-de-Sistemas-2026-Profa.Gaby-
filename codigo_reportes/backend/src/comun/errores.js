export class ErrorNegocio extends Error {
  constructor(mensaje, { status = 400, codigo = 'REGLA_NEGOCIO', detalle = undefined } = {}) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

export function manejadorErrores(err, _req, res, _next) {
  const status = err.status ?? 500;
  res.status(status).json({
    error: {
      codigo: err.codigo ?? 'ERROR_INTERNO',
      mensaje: status === 500 ? 'Error interno de la aplicación web' : err.message,
      ...(err.detalle ? { detalle: err.detalle } : {}),
    },
  });
}
