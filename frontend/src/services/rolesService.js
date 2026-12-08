import { apiFetch, apiUrl } from "../config/api";

const API_URL = apiUrl("/roles");

// CONSULTAR TODOS LOS ROLES
export const obtenerRoles = async () => {
    const respuesta = await apiFetch(API_URL);

    if (!respuesta.ok) {
        throw new Error("No se pudieron consultar los roles.");
    }

    const datos = await respuesta.json();

    return Array.isArray(datos) ? datos : datos.value || [];
};

// CONSULTAR TODOS LOS PERMISOS
export const obtenerPermisos = async () => {
    const respuesta = await apiFetch(`${API_URL}/permisos`);

    if (!respuesta.ok) {
        throw new Error("No se pudieron consultar los permisos.");
    }

    return await respuesta.json();
};

// CONSULTAR PERMISOS DE UN ROL
export const obtenerPermisosPorRol = async (idRol) => {
    const respuesta = await apiFetch(`${API_URL}/${idRol}/permisos`);

    if (!respuesta.ok) {
        throw new Error("No se pudieron consultar los permisos del rol.");
    }

    const datos = await respuesta.json();

    return Array.isArray(datos) ? datos : datos.value || [];
};

// REGISTRAR UN ROL
export const registrarRol = async (rol) => {
    const respuesta = await apiFetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(rol),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo registrar el rol.");
    }

    return datos;
};

// ACTUALIZAR UN ROL Y SUS PERMISOS
export const actualizarRol = async (idRol, rol) => {
    const respuesta = await apiFetch(`${API_URL}/${idRol}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(rol),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo actualizar el rol.");
    }

    return datos;
};

// CAMBIAR EL ESTADO DE UN ROL
export const cambiarEstadoRolSQL = async (idRol, habilitado) => {
    const respuesta = await apiFetch(`${API_URL}/${idRol}/estado`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ habilitado }),
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || "No se pudo cambiar el estado del rol.");
    }

    return datos;
};
