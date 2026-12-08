import { useEffect, useState } from "react";
import {
  obtenerPermisos,
  registrarRol,
  actualizarRol,
  cambiarEstadoRolSQL,
} from "../services/rolesService";
import "./Roles.css";

// Catálogo de módulos de SIGET-ZI
const modulos = [
  "Inventario",
  "Componentes",
  "Categorías",
  "Asignaciones",
  "Software y licencias",
  "Instalaciones de software",
  "Kardex",
  "Mantenimiento",
  "Gastos",
  "Incidencias",
  "Proveedores",
  "Colaboradores",
  "Ubicaciones",
  "Reportes",
  "Auditoría",
  "Usuarios",
  "Roles",
  "Configuración",
  "Garantías",
  "Configuración de red",
];

const acciones = ["Consultar", "Registrar", "Editar", "Eliminar"];

// Crear permisos vacíos
const crearPermisosVacios = () => {
  return modulos.reduce((resultado, modulo) => {
    resultado[modulo] = [];
    return resultado;
  }, {});
};

// Normalizar permisos
const normalizarPermisos = (permisos = {}) => {
  const resultado = crearPermisosVacios();

  modulos.forEach((modulo) => {
    resultado[modulo] = Array.isArray(permisos[modulo])
      ? permisos[modulo].filter((accion) => acciones.includes(accion))
      : [];
  });

  return resultado;
};

function Roles({
  roles = [],
  setRoles,
  usuarios = [],
  setUsuarios,
}) {
  const [rolSeleccionado, setRolSeleccionado] = useState(null);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [esRolTecnico, setEsRolTecnico] = useState(false);
  const [permisos, setPermisos] = useState(crearPermisosVacios());
  const [busqueda, setBusqueda] = useState("");
  const [modoEdicion, setModoEdicion] = useState(false);
  const [catalogoPermisos, setCatalogoPermisos] = useState([]);

  // Cargar catálogo de permisos
  useEffect(() => {
    const cargarPermisos = async () => {
      try {
        const datos = await obtenerPermisos();
        setCatalogoPermisos(datos);
      } catch (error) {
        console.error("Error al cargar permisos:", error);
        alert("No se pudieron cargar los permisos desde SQL Server.");
      }
    };

    cargarPermisos();
  }, []);

  // Identificar rol seleccionado
  const rolActual = roles.find(
    (rol) => String(rol.id) === String(rolSeleccionado)
  );

  // Identificar rol protegido
  const esProtegido = rolActual?.protegido === true;

  // El Administrador nunca puede ser clasificado como técnico
  const esRolAdministrador = (rol) =>
    String(rol?.nombre || "").trim().toLowerCase() === "administrador";

  // Estado de los roles
  const rolHabilitado = (rol) => rol.habilitado !== false;

  // Convertir permisos a registros de SQL Server
  const prepararPermisosSQL = (permisosSeleccionados) => {
    const normalizar = (texto) =>
      texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    return catalogoPermisos.map((permiso) => {
      const moduloUI = modulos.find(
        (modulo) =>
          normalizar(modulo) === normalizar(permiso.modulo)
      );

      const accionesSeleccionadas = moduloUI
        ? permisosSeleccionados[moduloUI] || []
        : [];

      return {
        id_permiso: permiso.id_permiso,
        autorizado: accionesSeleccionadas.includes(permiso.nombre),
      };
    });
  };

  // Seleccionar rol
  const seleccionarRol = (rol) => {
    setRolSeleccionado(rol.id);
    setNombre(rol.nombre || "");
    setDescripcion(rol.descripcion || "");
    setEsRolTecnico(
      !esRolAdministrador(rol) && rol.es_rol_tecnico === true
    );
    setPermisos(normalizarPermisos(rol.permisos));
    setModoEdicion(true);
  };

  // Limpiar formulario
  const nuevoRol = () => {
    setRolSeleccionado(null);
    setNombre("");
    setDescripcion("");
    setEsRolTecnico(false);
    setPermisos(crearPermisosVacios());
    setModoEdicion(false);
  };

  // Cambiar permiso individual
  const cambiarPermiso = (modulo, accion, marcado) => {
    if (esProtegido) return;

    setPermisos((permisosActuales) => {
      const permisosModulo = permisosActuales[modulo] || [];

      const nuevosPermisos = marcado
        ? [...permisosModulo, accion]
        : permisosModulo.filter((permiso) => permiso !== accion);

      return {
        ...permisosActuales,
        [modulo]: nuevosPermisos,
      };
    });
  };

  // Seleccionar todos los permisos de un módulo
  const cambiarTodosLosPermisos = (modulo, marcado) => {
    if (esProtegido) return;

    const normalizar = (texto) =>
      texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    const accionesDisponibles = catalogoPermisos
      .filter(
        (permiso) =>
          normalizar(permiso.modulo) === normalizar(modulo)
      )
      .map((permiso) => permiso.nombre);

    setPermisos((permisosActuales) => ({
      ...permisosActuales,
      [modulo]: marcado ? accionesDisponibles : [],
    }));
  };

  // Crear rol
  const crearRol = async () => {
    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      alert("Ingresa el nombre del rol.");
      return;
    }

    if (catalogoPermisos.length === 0) {
      alert("El catálogo de permisos todavía no está disponible.");
      return;
    }

    const existe = roles.some(
      (rol) =>
        rol.nombre.toLowerCase() === nombreLimpio.toLowerCase()
    );

    if (existe) {
      alert("Ya existe un rol con ese nombre.");
      return;
    }

    if (nombreLimpio.toLowerCase() === "administrador" && esRolTecnico) {
      alert("El rol Administrador no puede clasificarse como técnico.");
      return;
    }

    try {
      const resultado = await registrarRol({
        nombre: nombreLimpio,
        descripcion: descripcion.trim(),
        es_rol_tecnico: esRolTecnico,
        permisos: prepararPermisosSQL(permisos),
      });

      const nuevo = {
        id: resultado.id_rol,
        nombre: nombreLimpio,
        descripcion: descripcion.trim(),
        es_rol_tecnico: esRolTecnico,
        permisos: normalizarPermisos(permisos),
        habilitado: true,
        protegido: false,
      };

      setRoles((rolesActuales) => [...rolesActuales, nuevo]);

      alert("El rol se registró correctamente en SQL Server.");
      nuevoRol();
    } catch (error) {
      console.error("Error al registrar el rol:", error);
      alert(error.message || "No se pudo registrar el rol.");
    }
  };

  // Guardar cambios de rol
  const guardarCambios = async () => {
    if (!rolActual) {
      alert("Selecciona un rol para modificarlo.");
      return;
    }

    if (esProtegido) {
      alert("El rol Administrador está protegido y no puede modificarse.");
      return;
    }

    const nombreLimpio = nombre.trim();

    if (!nombreLimpio) {
      alert("Ingresa el nombre del rol.");
      return;
    }

    if (catalogoPermisos.length === 0) {
      alert("El catálogo de permisos todavía no está disponible.");
      return;
    }

    if (nombreLimpio.toLowerCase() === "administrador" && esRolTecnico) {
      alert("El rol Administrador no puede clasificarse como técnico.");
      return;
    }

    const nombreDuplicado = roles.some(
      (rol) =>
        String(rol.id) !== String(rolSeleccionado) &&
        rol.nombre.toLowerCase() === nombreLimpio.toLowerCase()
    );

    if (nombreDuplicado) {
      alert("Ya existe otro rol con ese nombre.");
      return;
    }

    try {
      await actualizarRol(rolSeleccionado, {
        nombre: nombreLimpio,
        descripcion: descripcion.trim(),
        es_rol_tecnico: esRolTecnico,
        permisos: prepararPermisosSQL(permisos),
      });

      const nombreAnterior = rolActual.nombre;

      setRoles((rolesActuales) =>
        rolesActuales.map((rol) =>
          String(rol.id) === String(rolSeleccionado)
            ? {
                ...rol,
                nombre: nombreLimpio,
                descripcion: descripcion.trim(),
                es_rol_tecnico: esRolTecnico,
                permisos: normalizarPermisos(permisos),
              }
            : rol
        )
      );

      if (nombreAnterior !== nombreLimpio && setUsuarios) {
        setUsuarios((usuariosActuales) =>
          usuariosActuales.map((usuario) =>
            String(usuario.rolId) === String(rolSeleccionado)
              ? { ...usuario, rol: nombreLimpio }
              : usuario
          )
        );
      }

      alert("Los cambios se guardaron correctamente en SQL Server.");
    } catch (error) {
      console.error("Error al actualizar el rol:", error);
      alert(error.message || "No se pudo actualizar el rol.");
    }
  };

  // Habilitar o deshabilitar rol
  const cambiarEstadoRol = async (rol) => {
    if (rol.protegido) {
      alert("El rol Administrador está protegido.");
      return;
    }

    const nuevoEstado = !rolHabilitado(rol);

    if (!nuevoEstado) {
      const usuariosAsignados = usuarios.filter(
        (usuario) =>
          String(usuario.rolId) === String(rol.id)
      ).length;

      const mensaje =
        usuariosAsignados > 0
          ? `Este rol está asignado a ${usuariosAsignados} usuario(s). Si lo deshabilitas, no aparecerá disponible para nuevas asignaciones. ¿Deseas continuar?`
          : "¿Deseas deshabilitar este rol?";

      if (!window.confirm(mensaje)) return;
    }

    try {
      await cambiarEstadoRolSQL(rol.id, nuevoEstado);

      setRoles((rolesActuales) =>
        rolesActuales.map((rolActualizado) =>
          String(rolActualizado.id) === String(rol.id)
            ? {
                ...rolActualizado,
                habilitado: nuevoEstado,
              }
            : rolActualizado
        )
      );

      alert(
        nuevoEstado
          ? "El rol se habilitó correctamente."
          : "El rol se deshabilitó correctamente."
      );
    } catch (error) {
      console.error("Error al cambiar el estado del rol:", error);
      alert(error.message || "No se pudo cambiar el estado del rol.");
    }
  };

  // Filtrar roles
  const rolesFiltrados = roles.filter((rol) =>
    rol.nombre.toLowerCase().includes(busqueda.toLowerCase())
  );

  const totalHabilitados = roles.filter(rolHabilitado).length;
  const totalDeshabilitados = roles.length - totalHabilitados;

  return (
    <div className="roles-container">
      <div className="roles-encabezado">
        <div>
          <h2>Administración de roles y permisos</h2>
          <p>
            Crea roles y define qué acciones pueden realizar
            dentro de SIGET-ZI.
          </p>
        </div>

        <div className="roles-resumen">
          <div className="roles-total">
            <span>Total de roles</span>
            <strong>{roles.length}</strong>
          </div>

          <div className="roles-total roles-total-activos">
            <span>Habilitados</span>
            <strong>{totalHabilitados}</strong>
          </div>

          <div className="roles-total roles-total-inactivos">
            <span>Deshabilitados</span>
            <strong>{totalDeshabilitados}</strong>
          </div>
        </div>
      </div>

      <div className="roles-contenido">
        {/* LISTADO DE ROLES */}
        <section className="roles-listado">
          <div className="roles-listado-encabezado">
            <div>
              <h3>Roles registrados</h3>
              <p>Selecciona un rol para consultar sus permisos.</p>
            </div>

            <button
              type="button"
              className="roles-btn-nuevo"
              onClick={nuevoRol}
            >
              + Nuevo rol
            </button>
          </div>

          <div className="roles-busqueda">
            <input
              type="text"
              placeholder="Buscar rol..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <div className="roles-lista">
            {rolesFiltrados.length === 0 ? (
              <div className="roles-lista-vacia">
                No se encontraron roles.
              </div>
            ) : (
              rolesFiltrados.map((rol) => (
                <div
                  key={rol.id}
                  className={`roles-elemento ${
                    String(rolSeleccionado) === String(rol.id)
                      ? "roles-elemento-seleccionado"
                      : ""
                  }`}
                >
                  <button
                    type="button"
                    className="roles-elemento-seleccionar"
                    onClick={() => seleccionarRol(rol)}
                  >
                    <div className="roles-elemento-info">
                      <strong>{rol.nombre}</strong>

                      <span>
                        {rol.protegido
                          ? "Rol protegido"
                          : rol.es_rol_tecnico
                            ? "Rol de técnicos de soporte"
                            : rol.descripcion || "Sin descripción"}
                      </span>
                    </div>

                    <span
                      className={`roles-estado ${
                        rolHabilitado(rol)
                          ? "roles-estado-activo"
                          : "roles-estado-inactivo"
                      }`}
                    >
                      {rolHabilitado(rol)
                        ? "Habilitado"
                        : "Deshabilitado"}
                    </span>
                  </button>

                  {!rol.protegido && (
                    <button
                      type="button"
                      className={`roles-btn-estado ${
                        rolHabilitado(rol)
                          ? "roles-btn-deshabilitar"
                          : "roles-btn-habilitar"
                      }`}
                      onClick={() => cambiarEstadoRol(rol)}
                    >
                      {rolHabilitado(rol)
                        ? "Deshabilitar"
                        : "Habilitar"}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* EDITOR DEL ROL */}
        <section className="roles-editor">
          <div className="roles-editor-encabezado">
            <div>
              <h3>
                {modoEdicion ? "Editar rol" : "Crear nuevo rol"}
              </h3>

              <p>
                {modoEdicion
                  ? "Consulta o modifica la información del rol."
                  : "Registra un rol y configura sus permisos."}
              </p>
            </div>
          </div>

          <div className="roles-campos">
            <div className="roles-campo">
              <label htmlFor="rol-nombre">Nombre del rol</label>
              <input
                id="rol-nombre"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Técnico de soporte"
                disabled={esProtegido}
              />
            </div>

            <div className="roles-campo">
              <label htmlFor="rol-descripcion">Descripción</label>
              <textarea
                id="rol-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Describe las responsabilidades de este rol..."
                rows="3"
                disabled={esProtegido}
              />
            </div>
          </div>

          <div className="roles-informacion-tecnica">
            <label>
              <input
                type="checkbox"
                checked={esRolTecnico}
                disabled={esProtegido}
                onChange={(e) => setEsRolTecnico(e.target.checked)}
              />
              <span>
                <strong>Este rol corresponde a técnicos de soporte</strong>
                <small>
                  Las cuentas activas con este rol podrán aparecer como
                  técnicos responsables en Mantenimiento.
                </small>
              </span>
            </label>
          </div>

          {modoEdicion && rolActual && (
            <div className="roles-informacion">
              <span>
                Estado:{" "}
                <strong>
                  {rolHabilitado(rolActual)
                    ? "Habilitado"
                    : "Deshabilitado"}
                </strong>
              </span>

              {esProtegido && (
                <p>
                  El Administrador está protegido. Su nombre y sus
                  permisos no pueden modificarse desde este módulo.
                </p>
              )}

              {!rolHabilitado(rolActual) && (
                <p>
                  Este rol está deshabilitado. Puedes consultar su
                  información o habilitarlo nuevamente desde el listado.
                </p>
              )}
            </div>
          )}

          <div className="roles-permisos-encabezado">
            <div>
              <h3>Permisos por módulo</h3>
              <p>
                Marca las acciones que podrá realizar este rol.
              </p>
            </div>
          </div>

          <div className="roles-permisos-lista">
            <div className="roles-permisos-titulos">
              <span>Módulo</span>
              {acciones.map((accion) => (
                <span key={accion}>{accion}</span>
              ))}
            </div>

            {modulos.map((modulo) => {
              const permisosModulo = permisos[modulo] || [];

              const normalizar = (texto) =>
                texto.normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .toLowerCase();

              const accionesDisponibles = catalogoPermisos
                .filter(
                  (permiso) =>
                    normalizar(permiso.modulo) === normalizar(modulo)
                )
                .map((permiso) => permiso.nombre);

              const todosSeleccionados =
                accionesDisponibles.length > 0 &&
                accionesDisponibles.every((accion) =>
                  permisosModulo.includes(accion)
                );

              return (
                <div className="roles-permiso-fila" key={modulo}>
                  <div className="roles-modulo-nombre">
                    <strong>{modulo}</strong>

                    <label className="roles-seleccionar-todos">
                      <input
                        type="checkbox"
                        checked={todosSeleccionados}
                        disabled={esProtegido}
                        onChange={(e) =>
                          cambiarTodosLosPermisos(
                            modulo,
                            e.target.checked
                          )
                        }
                      />
                      <span>Todos</span>
                    </label>
                  </div>

                  {acciones.map((accion) => (
                    <label
                      className="roles-permiso-checkbox"
                      key={`${modulo}-${accion}`}
                      title={`${accion} en ${modulo}`}
                    >
                      <input
                        type="checkbox"
                        checked={permisosModulo.includes(accion)}
                        disabled={
                          esProtegido ||
                          !accionesDisponibles.includes(accion)
                        }
                        onChange={(e) =>
                          cambiarPermiso(
                            modulo,
                            accion,
                            e.target.checked
                          )
                        }
                      />
                    </label>
                  ))}
                </div>
              );
            })}
          </div>

          <div className="roles-botones">
            <button
              type="button"
              className="roles-btn-limpiar"
              onClick={nuevoRol}
            >
              {modoEdicion ? "Nuevo rol" : "Limpiar"}
            </button>

            {modoEdicion ? (
              <button
                type="button"
                className="roles-btn-guardar"
                onClick={guardarCambios}
              >
                Guardar cambios
              </button>
            ) : (
              <button
                type="button"
                className="roles-btn-guardar"
                onClick={crearRol}
              >
                Crear rol
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default Roles;