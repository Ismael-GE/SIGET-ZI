
const API_URL = "http://localhost:3000/api/componentes";

// Procesar las respuestas del servidor
const procesarRespuesta = async (respuesta, mensajeError) => {
  let datos;

  try {
    datos = await respuesta.json();
  } catch {
    throw new Error("El servidor devolvió una respuesta no válida.");
  }

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || mensajeError);
  }

  return datos;
};

// Consultar componentes registrados
export const obtenerComponentes = async () => {
  const respuesta = await fetch(API_URL);
  const datos = await procesarRespuesta(
    respuesta,
    "Error al consultar los componentes."
  );

  return datos.componentes || [];
};

// Registrar un componente
export const registrarComponente = async (componente) => {
  const respuesta = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(componente),
  });

  return procesarRespuesta(
    respuesta,
    "Error al registrar el componente."
  );
};

// Actualizar un componente
export const actualizarComponente = async (id, componente) => {
  const respuesta = await fetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(componente),
  });

  return procesarRespuesta(
    respuesta,
    "Error al actualizar el componente."
  );
};

// Eliminar un componente
export const retirarComponente = async (id) => {
  const respuesta = await fetch(`${API_URL}/${id}`, {
    method: "DELETE",
  });

  return procesarRespuesta(
    respuesta,
    "Error al retirar el componente."
  );
};
