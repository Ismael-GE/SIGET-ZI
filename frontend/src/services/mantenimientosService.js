import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/mantenimientos");
// Consultar técnicos de soporte autorizados
export const obtenerTecnicos = async () => {
  const respuesta = await apiFetch(`${API_URL}/tecnicos`);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar técnicos.");
  }

  return Array.isArray(datos) ? datos : datos.value || [];
};
// Consultar mantenimientos
export const obtenerMantenimientos = async () => {
  const respuesta = await apiFetch(API_URL);
  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al consultar mantenimientos.");
  }

  return (Array.isArray(datos) ? datos : datos.value || []).map((m) => ({
    ...m,
    id: m.id_mantenimiento,
    equipoId: m.id_activo,
    numeroInventario: m.numero_inventario,
    tipoMantenimiento: m.tipo_mantenimiento,
    fechaIngreso: m.fecha_solicitud
      ? String(m.fecha_solicitud).slice(0, 10)
      : "",
    descripcion: m.falla_reportada || "",
    tecnicoResponsable:
      [m.nombre_tecnico, m.apellidos_tecnico]
        .filter(Boolean)
        .join(" ") || m.proveedor || "",
    estadoMantenimiento: m.estado_mantenimiento,
    fechaInicio: m.fecha_inicio
      ? String(m.fecha_inicio).slice(0, 10)
      : "",
    fechaFinalizacion: m.fecha_finalizacion
      ? String(m.fecha_finalizacion).slice(0, 10)
      : "",
    diagnosticoFinal: m.diagnostico || "",
    trabajoRealizado: m.actividades_realizadas || "",
    condicionFinal: m.resultado || "",
    observacionesFinales: m.observaciones || "",
  }));
};

// Registrar mantenimiento
export const registrarMantenimiento = async (mantenimiento) => {
  const respuesta = await apiFetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(mantenimiento),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al registrar mantenimiento.");
  }

  return datos;
};

// Actualizar mantenimiento
export const actualizarMantenimiento = async (id, mantenimiento) => {
  const respuesta = await apiFetch(`${API_URL}/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(mantenimiento),
  });

  const datos = await respuesta.json();

  if (!respuesta.ok) {
    throw new Error(datos.mensaje || "Error al actualizar mantenimiento.");
  }

  return datos;
};
