import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/tablas");
const API_CATEGORIAS_URL = apiUrl("/categorias");

// Procesar respuestas del servidor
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

// Consultar direcciones
export const obtenerDirecciones = async () => {
    const respuesta = await apiFetch(`${API_URL}/direcciones`);
    return await procesarRespuesta(respuesta, "Error al consultar las direcciones");
};

// Consultar departamentos
export const obtenerDepartamentos = async () => {
    const respuesta = await apiFetch(`${API_URL}/departamentos`);
    return await procesarRespuesta(respuesta, "Error al consultar los departamentos");
};

// Consultar sedes
export const obtenerSedes = async () => {
    const respuesta = await apiFetch(`${API_URL}/sedes`);
    return await procesarRespuesta(respuesta, "Error al consultar las sedes");
};

// Consultar ubicaciones
export const obtenerUbicaciones = async () => {
    const respuesta = await apiFetch(`${API_URL}/ubicaciones`);
    return await procesarRespuesta(respuesta, "Error al consultar las ubicaciones");
};

// Consultar tipos de componentes habilitados
export const obtenerTiposComponentes = async () => {
    const respuesta = await apiFetch(`${API_URL}/tipos-componentes`);
    return await procesarRespuesta(respuesta, "Error al consultar los tipos de componentes");
};

// Consultar colaboradores activos
export const obtenerColaboradores = async () => {
    const respuesta = await apiFetch(apiUrl("/colaboradores"));
    return await procesarRespuesta(respuesta, "Error al consultar los colaboradores");
};

// Consultar todas las categorías
export const obtenerCategorias = async () => {
    const respuesta = await apiFetch(API_CATEGORIAS_URL);
    return await procesarRespuesta(respuesta, "Error al consultar las categorías");
};

// Registrar una categoría
export const registrarCategoria = async (categoria) => {
    const respuesta = await apiFetch(API_CATEGORIAS_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ categoria })
    });

    return await procesarRespuesta(respuesta, "Error al registrar la categoría");
};

// Actualizar una categoría
export const actualizarCategoria = async (id, categoria) => {
    const respuesta = await apiFetch(`${API_CATEGORIAS_URL}/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ categoria })
    });

    return await procesarRespuesta(respuesta, "Error al actualizar la categoría");
};

// Cambiar el estado de una categoría
export const cambiarEstadoCategoria = async (id, habilitado) => {
    const respuesta = await apiFetch(`${API_CATEGORIAS_URL}/${id}/estado`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ habilitado })
    });

    return await procesarRespuesta(respuesta, "Error al cambiar el estado de la categoría");
};
