// Un origen común para las llamadas JSON en desarrollo.
export default {
  server: { host: "127.0.0.1", proxy: { "/api": "http://127.0.0.1:3001" } },
};
