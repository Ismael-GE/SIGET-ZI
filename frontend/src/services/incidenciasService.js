const API_URL = "http://localhost:3000/api/incidencias";

// Consultar incidencias
export const obtenerIncidencias = async () => {
  const respuesta = await fetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar incidencias.");
  }

  return datos;
};

// Registrar incidencia
export const registrarIncidencia = async (incidencia) => {
  const respuesta = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(incidencia),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al registrar incidencia.");
  }

  return datos;
};

// Actualizar incidencia
export const actualizarIncidencia = async (id, incidencia) => {
  const respuesta = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(incidencia),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al actualizar incidencia.");
  }

  return datos;
};
