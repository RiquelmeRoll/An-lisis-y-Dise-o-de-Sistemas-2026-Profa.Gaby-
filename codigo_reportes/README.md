# Abarrotec MCC/MR — código para Visual Studio Code

Módulos de **corte de caja (MCC)** y **reportes (MR)** con el stack del repositorio:
React 18, Node.js 24, Express 5.3 y MySQL 8.0.46.

> Visual Studio Code es el entorno apropiado para este stack. Visual Studio
> (el IDE de .NET) obligaría a cambiar el backend a C# y rompería la tabla de
> tecnologías del equipo. Si la profesora pide literalmente Visual Studio,
> hay que decidir el cambio de stack antes de seguir codificando.

## Abrir en Visual Studio Code

1. Abrir `Abarrotec-MCC-MR.code-workspace`.
2. Crear la base con `database/001_mcc_mr.sql`.
3. Copiar `backend/.env.example` a `backend/.env` y poner las credenciales locales.
4. En terminal integrada: `cd backend && npm install && npm test && npm run dev`.
5. En otra terminal: `cd frontend && npm install && npm run dev`.
6. Depurar con **Run and Debug → Backend MCC/MR**.

## Dónde va en las ramas del equipo

Copiar sin renombrar variables:

```text
backend/src/modulos/corte-caja/   -> carpeta del módulo de corte en su rama
backend/src/modulos/reportes/     -> carpeta del módulo de reportes en su rama
backend/src/comun/                -> carpeta común compartida
frontend/src/modulos/corte-caja/  -> vista de corte
frontend/src/modulos/reportes/    -> vista de reportes
database/001_mcc_mr.sql           -> scripts SQL del proyecto
backend/test/reglas.test.js       -> pruebas del backend
```

## Verificación

- Variables, RN, RF y RNF: `VERIFICACION_VARIABLES_RN_RF_RNF.md`.
- Reglas probadas sin base de datos: `cd backend && npm test`.
- La API exige sesión del módulo de acceso; en desarrollo local se simula con
  encabezados `x-usuario-id` y `x-usuario-rol`. Nunca usarlos en producción.
