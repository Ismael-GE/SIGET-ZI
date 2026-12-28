
import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/asignaciones");

// PROCESAR RESPUESTAS DEL SERVIDOR

const procesarRespuesta = async (respuesta, mensajeError) => {
  let datos = {};

  try {
    datos = await respuesta.json();
  } catch {
    throw new Error("El servidor devolvió una respuesta no válida.");
  }

  if (!respuesta.ok) {
    throw new Error(
      datos.mensaje ||
      datos.error ||
      mensajeError
    );
  }

  return datos;
};

// NORMALIZAR NOMBRES

const obtenerNombreColaborador = (asignacion) =>
  [
    asignacion.nombre_colaborador,
    asignacion.apellidos_colaborador,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || "Sin colaborador";

// CONSULTAR ASIGNACIONES

export const obtenerAsignaciones = async () => {
  const respuesta = await apiFetch(API_URL);

  const datos = await procesarRespuesta(
    respuesta,
    "No fue posible consultar las asignaciones."
  );

  if (!Array.isArray(datos.asignaciones)) {
    throw new Error(
      "El servidor no devolvió una lista válida de asignaciones."
    );
  }

  return datos.asignaciones.map((asignacion) => ({
    ...asignacion,

    id: asignacion.id_asignacion,
    idActivo: asignacion.id_activo,

    numeroInventario: asignacion.numero_inventario,
    marca: asignacion.marca,
    modelo: asignacion.modelo,

    idColaborador: asignacion.id_colaborador,
    colaborador: obtenerNombreColaborador(asignacion),

    idDepartamento: asignacion.id_departamento,
    departamento: asignacion.departamento,

    idUbicacion: asignacion.id_ubicacion,
    ubicacion: asignacion.ubicacion,

    idUsuarioEntrega: asignacion.id_usuario_entrega,
    usuarioEntrega: asignacion.usuario_entrega,

    idUsuarioRecepcion: asignacion.id_usuario_recepcion,
    usuarioRecepcion: asignacion.usuario_recepcion,

    fechaAsignacion: asignacion.fecha_asignacion,
    fechaDevolucionPrevista:
      asignacion.fecha_devolucion_prevista,

    fechaFinalizacion: asignacion.fecha_devolucion_real,

    tipoAsignacion: asignacion.tipo_asignacion,
    estadoAsignacion: asignacion.estado_asignacion,

    condicionEntrega: asignacion.condicion_entrega,
    condicionDevolucion: asignacion.condicion_devolucion,
  }));
};

// REGISTRAR ASIGNACIÓN

export const registrarAsignacion = async (asignacion) => {
  const respuesta = await apiFetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(asignacion),
  });

  return procesarRespuesta(
    respuesta,
    "No fue posible registrar la asignación."
  );
};

// FINALIZAR O REASIGNAR

export const finalizarAsignacion = async (
  id_asignacion,
  informacion
) => {
  if (!id_asignacion) {
    throw new Error("No se recibió un identificador de asignación válido.");
  }

  const respuesta = await apiFetch(
    `${API_URL}/${encodeURIComponent(id_asignacion)}/finalizar`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(informacion),
    }
  );

  return procesarRespuesta(
    respuesta,
    "No fue posible finalizar la asignación."
  );
};

// CONSULTAR MOVIMIENTOS DEL KARDEX

export const obtenerMovimientosKardex = async () => {
  const respuesta = await apiFetch(`${API_URL}/kardex`);

  const datos = await procesarRespuesta(
    respuesta,
    "No fue posible consultar el Kardex."
  );

  if (!Array.isArray(datos.movimientos)) {
    throw new Error(
      "El servidor no devolvió una lista válida de movimientos."
    );
  }

  return datos.movimientos.map((movimiento) => ({
    ...movimiento,

    id: movimiento.id_evento,
    idActivo: movimiento.id_activo,

    numeroInventario: movimiento.numero_inventario,

    idTipoEvento: movimiento.id_tipo_evento,
    tipoEvento: movimiento.tipo_evento,

    idUsuario: movimiento.id_usuario,
    usuario: movimiento.nombre_usuario,

    fecha: movimiento.fecha_evento,
    descripcion: movimiento.descripcion,

    estadoAnterior: movimiento.estado_anterior,
    estadoNuevo: movimiento.estado_nuevo,

    valorAnterior: movimiento.valor_anterior,
    valorNuevo: movimiento.valor_nuevo,

    observaciones: movimiento.observaciones,
  }));
};
