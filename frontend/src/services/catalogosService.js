
const API_URL = "http://localhost:3000/api/tablas";

// Consultar direcciones
export const obtenerDirecciones = async () => {
    const respuesta = await fetch(`${API_URL}/direcciones`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar las direcciones");
    }

    return await respuesta.json();
};

// Consultar departamentos
export const obtenerDepartamentos = async () => {
    const respuesta = await fetch(`${API_URL}/departamentos`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar los departamentos");
    }

    return await respuesta.json();
};

// Consultar sedes
export const obtenerSedes = async () => {
    const respuesta = await fetch(`${API_URL}/sedes`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar las sedes");
    }

    return await respuesta.json();
};

// Consultar ubicaciones
export const obtenerUbicaciones = async () => {
    const respuesta = await fetch(`${API_URL}/ubicaciones`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar las ubicaciones");
    }

    return await respuesta.json();
};
// Consultar tipos de componentes habilitados
export const obtenerTiposComponentes = async () => {
    const respuesta = await fetch(`${API_URL}/tipos-componentes`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar los tipos de componentes");
    }

    return await respuesta.json();
};
// Consultar colaboradores activos
export const obtenerColaboradores = async () => {
    const respuesta = await fetch(`${API_URL}/colaboradores`);

    if (!respuesta.ok) {
        throw new Error("Error al consultar los colaboradores");
    }

    return await respuesta.json();
};