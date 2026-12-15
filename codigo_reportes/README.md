# Abarrotec MCC/MR

Módulos de **corte de caja (MCC)** y **reportes (MR)** codificados con las
herramientas ya preseleccionadas por el equipo: React 18, Node.js 24,
Express 5.3 y MySQL 8.0.46.

## Ejecutar

1. Crear la base con el script SQL del módulo (`001_mcc_mr.sql`).
2. Copiar `backend/.env.example` a `backend/.env` y poner las credenciales locales.
3. Backend: `cd backend && npm install && npm test && npm run dev`.
4. Frontend: `cd frontend && npm install && npm run dev`.

## Verificación

- Reglas probadas sin base de datos: `cd backend && npm test`.
- La API exige sesión del módulo de acceso; en desarrollo local se simula con
  encabezados `x-usuario-id` y `x-usuario-rol`. Nunca usarlos en producción.
- Variables, RN, RF y RNF se verificaron contra los documentos del módulo.
