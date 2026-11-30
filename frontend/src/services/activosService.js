const API_URL = "http://localhost:3000/api/activos";

// Consultar los activos registrados en SQL Server
export const obtenerActivos = async () => {
  try {
    const respuesta = await fetch(API_URL);

    if (!respuesta.ok) {
      throw new Error("No fue posible consultar los activos");
    }

    const datos = await respuesta.json();
    return datos.activos;
  } catch (error) {
    console.error("Error al consultar los activos:", error);
    throw error;
  }
};

// Consultar los tipos y estados de activos
export const obtenerCatalogosActivos = async () => {
  try {
    const respuesta = await fetch(`${API_URL}/catalogos`);

    if (!respuesta.ok) {
      throw new Error("No fue posible consultar los catálogos");
    }

    return await respuesta.json();
  } catch (error) {
    console.error("Error al consultar los catálogos:", error);
    throw error;
  }
};
