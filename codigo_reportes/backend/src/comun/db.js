import mysql from 'mysql2/promise';

// AbarrotecBD (MySQL 8.0.46 según Tecnologias-Versiones del repositorio).
export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'abarrotec',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'abarrotec',
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: false, // DECIMAL llega como string: no se pierde precisión (RN13)
  timezone: 'Z',
});
