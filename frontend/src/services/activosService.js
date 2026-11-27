const API_URL = "http://localhost:3000/api/activos";

// Consultar los activos registrados
export const obtenerActivos = async () => {
  const respuesta = await fetch(API_URL);

  if (!respuesta.ok) {
    throw new Error("No fue posible consultar los activos");
  }

  const datos = await respuesta.json();

  return datos.activos;
};

// Consultar tipos y estados de activos
export const obtenerCatalogosActivos = async () => {
  const respuesta = await fetch(`${API_URL}/catalogos`);

  if (!respuesta.ok) {
    throw new Error("No fue posible consultar los catálogos");
  }

  return await respuesta.json();
};