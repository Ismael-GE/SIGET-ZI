
const API_URL = "http://localhost:3000/api/gastos";

// Consultar gastos registrados.
export const obtenerGastos = async () => {
  const respuesta = await fetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar gastos.");
  }

  return datos.map((gasto) => ({
    ...gasto,
    id: gasto.id,
    id_activo: gasto.id_activo,
    fecha_gasto: gasto.fecha_gasto
      ? String(gasto.fecha_gasto).slice(0, 10)
      : "",
  }));
};

// Registrar un gasto.
export const registrarGasto = async (gasto) => {
  const respuesta = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(gasto),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al registrar el gasto.");
  }

  return datos;
};
