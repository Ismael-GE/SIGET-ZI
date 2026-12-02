
const API_URL = "http://localhost:3000/api/mantenimientos";

// Consultar mantenimientos
export const obtenerMantenimientos = async () => {
  const respuesta = await fetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar mantenimientos.");
  }

  return datos;
};

// Registrar mantenimiento
export const registrarMantenimiento = async (mantenimiento) => {
  const respuesta = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(mantenimiento),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al registrar mantenimiento.");
  }

  return datos;
};

// Actualizar mantenimiento
export const actualizarMantenimiento = async (id, mantenimiento) => {
  const respuesta = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(mantenimiento),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al actualizar mantenimiento.");
  }

  return datos;
};
