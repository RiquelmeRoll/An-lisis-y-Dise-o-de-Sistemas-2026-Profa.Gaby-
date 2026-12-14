// MCon_CU19. Misma aritmética para la vista previa y la API. Los montos
// llegan en texto decimal y solo se opera con centavos enteros.
export function centavos(valor) {
  if (typeof valor !== "string" || !/^\d{1,10}(\.\d{1,2})?$/.test(valor))
    return null;
  const [pesos, fraccion = ""] = valor.split(".");
  return Number(pesos) * 100 + Number(fraccion.padEnd(2, "0"));
}
export const dinero = (n) => (n / 100).toFixed(2);
export const unidades = [5, 10, 20, 25, 50, 100];
export const direcciones = {
  cliente: "Hacia abajo · cliente",
  negocio: "Hacia arriba · negocio",
  cercano: "Al más cercano",
};
export function calcular(original, regla, medio) {
  let ajuste = 0;
  if (regla && regla.medios.includes(medio)) {
    const resto = original % regla.unidad;
    const subir =
      regla.direccion === "negocio" ||
      (regla.direccion === "cercano" && resto * 2 >= regla.unidad);
    ajuste = resto && subir ? regla.unidad - resto : -resto;
  }
  return {
    original: dinero(original),
    ajuste: dinero(ajuste),
    total: dinero(original + ajuste),
  };
}
