
import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/gastos");

const obtenerDatosRespuesta = async (respuesta, mensajeError) => {
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || mensajeError);
  }

  return datos;
};

export const obtenerGastos = async () => {
  const respuesta = await apiFetch(API_URL);
  const datos = await obtenerDatosRespuesta(
    respuesta,
    "Error al consultar gastos."
  );

  return datos.map((gasto) => ({
    ...gasto,
    id: gasto.id_gasto || gasto.id,
    fecha_gasto: gasto.fecha_gasto
      ? String(gasto.fecha_gasto).slice(0, 10)
      : "",
  }));
};

export const registrarGasto = async (gasto) => {
  const respuesta = await apiFetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(gasto),
  });

  return obtenerDatosRespuesta(
    respuesta,
    "Error al registrar el gasto."
  );
};

export const actualizarGasto = async (id, gasto) => {
  const respuesta = await apiFetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(gasto),
  });

  return obtenerDatosRespuesta(
    respuesta,
    "Error al actualizar el gasto."
  );
};
