import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/proveedores");

// Consultar proveedores registrados
export const obtenerProveedores = async () => {
  try {
    const respuesta = await apiFetch(API_URL);

    if (!respuesta.ok) {
      throw new Error("No fue posible consultar los proveedores");
    }

    return await respuesta.json();

  } catch (error) {
    console.error("Error al consultar proveedores:", error);
    throw error;
  }
};

// Registrar un proveedor en SQL Server
export const registrarProveedor = async (proveedor) => {
  try {
    const respuesta = await apiFetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(proveedor),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(datos.mensaje || "No fue posible registrar el proveedor");
    }

    return datos;

  } catch (error) {
    console.error("Error al registrar proveedor:", error);
    throw error;
  }
};
// Actualizar un proveedor en SQL Server
export const actualizarProveedor = async (id, proveedor) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(proveedor),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(datos.mensaje || "No fue posible actualizar el proveedor");
    }

    return datos;

  } catch (error) {
    console.error("Error al actualizar proveedor:", error);
    throw error;
  }
};
// Cambiar estado de un proveedor en SQL Server
export const cambiarEstadoProveedor = async (id, estado) => {
  try {
    const respuesta = await apiFetch(`${API_URL}/${id}/estado`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        estado_proveedor: estado,
      }),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
      throw new Error(
        datos.mensaje || "No fue posible cambiar el estado del proveedor."
      );
    }

    return datos;
  } catch (error) {
    console.error("Error al cambiar estado del proveedor:", error);
    throw error;
  }
};
