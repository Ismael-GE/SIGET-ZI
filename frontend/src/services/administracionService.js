import { apiFetch, apiUrl } from "../config/api";

async function solicitar(path, options, fallback) {
  const response = await apiFetch(apiUrl(path), options);

  let data = {};

  try {
    data = await response.json();
  } catch {
    throw new Error("Respuesta no válida del servidor.");
  }

  if (!response.ok) {
    throw new Error(data.mensaje || fallback);
  }

  return data;
}

export const obtenerInstalaciones = () =>
  solicitar(
    "/instalaciones-software",
    null,
    "No se pudieron consultar las instalaciones."
  );

export const obtenerClaveInstalacion = (id) =>
  solicitar(
    `/instalaciones-software/${id}/clave`,
    null,
    "No se pudo consultar la clave de licencia."
  );

export const registrarInstalacion = (data) =>
  solicitar(
    "/instalaciones-software",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No se pudo registrar la instalación."
  );

export const actualizarInstalacion = (id, data) =>
  solicitar(
    `/instalaciones-software/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No se pudo actualizar la instalación."
  );

export const eliminarInstalacion = (id) =>
  solicitar(
    `/instalaciones-software/${id}`,
    {
      method: "DELETE",
    },
    "No se pudo eliminar la instalación."
  );

// ======================================================
// CONFIGURACIÓN DE RED
// ======================================================

export const obtenerConfiguracionesRed = () =>
  solicitar(
    "/red",
    null,
    "No fue posible consultar las configuraciones de red."
  );

export const registrarConfiguracionRed = (data) =>
  solicitar(
    "/red",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No fue posible registrar la configuración de red."
  );

export const actualizarConfiguracionRed = (id, data) =>
  solicitar(
    `/red/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No fue posible actualizar la configuración de red."
  );

export const finalizarConfiguracionRed = (id) =>
  solicitar(
    `/red/${id}/finalizar`,
    {
      method: "PATCH",
    },
    "No fue posible finalizar la configuración de red."
  );

export const eliminarConfiguracionRed = (id) =>
  solicitar(
    `/red/${id}`,
    {
      method: "DELETE",
    },
    "No se pudo eliminar la configuración de red."
  );

// ======================================================
// USUARIOS
// ======================================================

export const obtenerUsuarios = () =>
  solicitar(
    "/usuarios",
    null,
    "No se pudieron consultar los usuarios."
  );

export const crearUsuario = (data) =>
  solicitar(
    "/usuarios",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No se pudo crear el usuario."
  );

export const actualizarUsuario = (id, data) =>
  solicitar(
    `/usuarios/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No se pudo actualizar el usuario."
  );

// ======================================================
// AUDITORÍA
// ======================================================

export const obtenerAuditoria = () =>
  solicitar(
    "/auditoria",
    null,
    "No se pudo consultar la auditoría."
  );

// ======================================================
// REPORTES
// ======================================================

export const obtenerResumenReportes = () =>
  solicitar(
    "/reportes/resumen",
    null,
    "No se pudo consultar el resumen de reportes."
  );

export const obtenerActivosPorEstado = () =>
  solicitar(
    "/reportes/activos-por-estado",
    null,
    "No se pudo consultar el reporte de activos."
  );

// ======================================================
// UBICACIONES
// ======================================================

export const obtenerUbicacionesGestion = () =>
  solicitar(
    "/ubicaciones",
    null,
    "No se pudieron consultar las ubicaciones."
  );

export const registrarUbicacion = (data) =>
  solicitar(
    "/ubicaciones",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No se pudo registrar la ubicación."
  );

export const actualizarUbicacion = (id, data) =>
  solicitar(
    `/ubicaciones/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No se pudo actualizar la ubicación."
  );

export const cambiarEstadoUbicacion = (id, habilitado) =>
  solicitar(
    `/ubicaciones/${id}/estado`,
    {
      method: "PATCH",
      body: JSON.stringify({ habilitado }),
    },
    "No se pudo cambiar el estado de la ubicación."
  );

// ======================================================
// COLABORADORES
// ======================================================

export const crearColaborador = (data) =>
  solicitar(
    "/colaboradores",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No se pudo registrar el colaborador."
  );

export const actualizarColaborador = (id, data) =>
  solicitar(
    `/colaboradores/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No se pudo actualizar el colaborador."
  );

// ======================================================
// INVENTARIO DE SOFTWARE Y LICENCIAS
// ======================================================

export const obtenerLicenciasSoftware = () =>
  solicitar(
    "/software",
    null,
    "No se pudo consultar el inventario de licencias."
  );

export const registrarLicenciaSoftware = (data) =>
  solicitar(
    "/software",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    "No se pudo registrar la licencia."
  );

export const obtenerClaveLicencia = (id) =>
  solicitar(
    `/software/${id}/clave`,
    null,
    "No se pudo consultar la clave de licencia."
  );

// ======================================================
// ADMINISTRACIÓN E HISTORIAL DE LICENCIAS
// ======================================================

// Editar información de una licencia.
export const actualizarLicenciaSoftware = (id, data) =>
  solicitar(
    `/software/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    },
    "No se pudo actualizar la licencia."
  );

// Dar de baja una licencia sin eliminar su registro.
export const darDeBajaLicenciaSoftware = (id) =>
  solicitar(
    `/software/${id}/baja`,
    {
      method: "PATCH",
    },
    "No se pudo dar de baja la licencia."
  );

// Consultar el historial de movimientos de una licencia.
export const obtenerMovimientosLicencia = async (id) => {
  const response = await apiFetch(
    apiUrl(`/software/${id}/movimientos`)
  );

  const texto = await response.text();

  let data;

  try {
    data = JSON.parse(texto);
  } catch {
    console.error(
      "Respuesta no JSON del historial:",
      response.status,
      texto
    );

    throw new Error(
      `El servidor respondió con HTTP ${response.status}, pero no devolvió JSON. Revisa la consola (F12).`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.mensaje || "No se pudo consultar el historial."
    );
  }

  return data;
};
