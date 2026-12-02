
const API_URL = "http://localhost:3000/api/garantias";

// Consultar garantías
export const obtenerGarantias = async () => {
  const respuesta = await fetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar garantías.");
  }

  return datos;
};
// Actualizar garantía
export const actualizarGarantia = async (id, garantia) => {
  const respuesta = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(garantia),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al actualizar garantía.");
  }

  return datos;
};
// Registrar garantía
export const registrarGarantia = async (garantia) => {
  const respuesta = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(garantia),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al registrar garantía.");
  }

  return datos;
};
