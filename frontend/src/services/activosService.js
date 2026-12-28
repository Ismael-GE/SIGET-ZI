import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/activos");

const procesarRespuesta = async (respuesta, mensajeError) => {
  let datos = {};

  try {
    const contenido = await respuesta.text();
    datos = contenido ? JSON.parse(contenido) : {};
  } catch {
    datos = {};
  }

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || datos.error || mensajeError);
  }

  return datos;
};

export const obtenerActivos = async () => {
  try {
    const respuesta = await apiFetch(API_URL);
    const datos = await procesarRespuesta(respuesta, "No fue posible consultar los activos.");

    if (!Array.isArray(datos.activos)) {
      throw new Error("La respuesta del servidor no contiene una lista válida de activos.");
    }

    return datos.activos;
  } catch (error) {
    console.error("Error al consultar los activos:", error);
    throw error;
  }
};

export const obtenerCatalogosActivos = async () => {
  try {
    const respuesta = await apiFetch(`${API_URL}/catalogos`);
    return await procesarRespuesta(respuesta, "No fue posible consultar los catálogos.");
  } catch (error) {
    console.error("Error al consultar los catálogos:", error);
    throw error;
  }
};

export const registrarActivo = async (activo) => {
  try {
    const respuesta = await apiFetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(activo),
    });
    return await procesarRespuesta(respuesta, "No fue posible registrar el activo.");
  } catch (error) {
    console.error("Error al registrar el activo:", error);
    throw error;
  }
};

export const actualizarActivo = async (id_activo, activo) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id_activo}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(activo),
    });
    return await procesarRespuesta(respuesta, "No fue posible actualizar el activo.");
  } catch (error) {
    console.error("Error al actualizar el activo:", error);
    throw error;
  }
};

export const actualizarEstadoActivo = async (id_activo, estado_activo, detalles = {}) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id_activo}/estado`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...detalles, estado_activo }),
    });
    return await procesarRespuesta(respuesta, "No fue posible actualizar el estado del activo.");
  } catch (error) {
    console.error("Error al actualizar el estado del activo:", error);
    throw error;
  }
};
