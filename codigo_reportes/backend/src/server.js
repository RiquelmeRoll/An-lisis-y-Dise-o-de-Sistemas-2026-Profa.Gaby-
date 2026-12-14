import express from 'express';
import cors from 'cors';
import { manejadorErrores } from './comun/errores.js';
import { rutasReportes } from './modulos/reportes/reportes.routes.js';

const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json());

// Integración pendiente con el módulo de acceso/sesión del equipo:
// debe poblar req.usuario = { id, rol } desde la sesión verificada.
// Solo en desarrollo se aceptan encabezados para probar MCC/MR en Visual Studio Code.
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== 'production' && req.get('x-usuario-id')) {
    req.usuario = { id: Number(req.get('x-usuario-id')), rol: req.get('x-usuario-rol') ?? 'EMPLEADO' };
  }
  next();
});

app.get('/api/salud', (_req, res) => res.json({ estado: 'ok', modulos: ['MR'] }));
app.use('/api/reportes', rutasReportes);
app.use(manejadorErrores);

const puerto = Number(process.env.PORT ?? 3000);
app.listen(puerto, () => console.log(`Abarrotec MCC/MR escuchando en http://localhost:${puerto}`));
