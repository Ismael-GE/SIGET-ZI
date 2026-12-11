
import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/garantias");

// Procesar respuestas del servidor
const procesarRespuesta = async (respuesta, mensajeError) => {
  let datos;

  try {
    datos = await respuesta.json();
  } catch {
    throw new Error(
      respuesta.ok
        ? "El servidor devolvió una respuesta no válida."
        : "No se pudo comunicar correctamente con el servidor."
    );
  }

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || mensajeError);
  }

  return datos;
};

// ==========================================
// CONSULTAR GARANTÍAS
// ==========================================

export const obtenerGarantias = async () => {
  const respuesta = await apiFetch(API_URL);

  return procesarRespuesta(
    respuesta,
    "Error al consultar garantías."
  );
};

// ==========================================
// REGISTRAR GARANTÍA
// ==========================================

export const registrarGarantia = async (garantia) => {
  const respuesta = await apiFetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(garantia),
  });

  return procesarRespuesta(
    respuesta,
    "Error al registrar garantía."
  );
};

// ==========================================
// ACTUALIZAR GARANTÍA
// ==========================================

export const actualizarGarantia = async (id, garantia) => {
  const respuesta = await apiFetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(garantia),
  });

  return procesarRespuesta(
    respuesta,
    "Error al actualizar garantía."
  );
};
