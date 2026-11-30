
const API_URL = "http://localhost:3000/api/proveedores";

// Consultar proveedores registrados
export const obtenerProveedores = async () => {
  try {
    const respuesta = await fetch(API_URL);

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
    const respuesta = await fetch(API_URL, {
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
