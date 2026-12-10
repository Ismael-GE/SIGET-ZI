import { apiFetch, apiUrl } from "../config/api";
const API_URL = apiUrl("/incidencias");

 
// Consultar técnicos activos de soporte
export const obtenerTecnicosIncidencias = async () => {
  const respuesta = await apiFetch(`${API_URL}/tecnicos`);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar técnicos.");
  }

  return datos;
};

// Consultar incidencias
export const obtenerIncidencias = async () => {
  const respuesta = await apiFetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar incidencias.");
  }

  return datos;
};

// Registrar incidencia
export const registrarIncidencia = async (incidencia) => {
  const respuesta = await apiFetch(API_URL, {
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
  const respuesta = await apiFetch(`${API_URL}/${id}`, {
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
