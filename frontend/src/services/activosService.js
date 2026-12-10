
import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/activos");

// Consultar los activos registrados en SQL Server
export const obtenerActivos = async () => {
  try {
    const respuesta = await apiFetch(API_URL);

    if (!respuesta.ok) {
      throw new Error("No fue posible consultar los activos.");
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
    const respuesta = await apiFetch(`${API_URL}/catalogos`);

    if (!respuesta.ok) {
      throw new Error("No fue posible consultar los catálogos.");
    }

    return await respuesta.json();

  } catch (error) {
    console.error("Error al consultar los catálogos:", error);
    throw error;
  }
};

// Registrar un activo en SQL Server
export const registrarActivo = async (activo) => {
  try {
    const respuesta = await apiFetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(activo),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(
        datos.mensaje || "No fue posible registrar el activo."
      );
    }

    return datos;

  } catch (error) {
    console.error("Error al registrar el activo:", error);
    throw error;
  }
};

// Actualizar un activo en SQL Server
export const actualizarActivo = async (id_activo, activo) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id_activo}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(activo),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(
        datos.mensaje || "No fue posible actualizar el activo."
      );
    }

    return datos;

  } catch (error) {
    console.error("Error al actualizar el activo:", error);
    throw error;
  }
};

// Actualizar solamente el estado de un activo
export const actualizarEstadoActivo = async (
  id_activo,
  estado_activo,
  detalles = {}
) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id_activo}/estado`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        estado_activo,
        ...detalles,
      }),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(
        datos.mensaje ||
        "No fue posible actualizar el estado del activo."
      );
    }

    return datos;

  } catch (error) {
    console.error("Error al actualizar el estado del activo:", error);
    throw error;
  }
};
