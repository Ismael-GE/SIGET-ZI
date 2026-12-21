
import { useState } from "react";
import {
  crearUsuario,
  actualizarUsuario,
  obtenerUsuarios,
  obtenerHistorialUsuario
} from "../services/administracionService";
import "./Usuarios.css";

const DEPARTAMENTO_TECNICO = "tecnologias de la informacion";

function obtenerIdRol(rol) {
  return rol?.id_rol ?? rol?.id ?? "";
}

function esRolAdministrador(rol) {
  return String(rol?.nombre || "").trim().toLowerCase() === "administrador";
}

function esRolTecnico(rol) {
  return (
    rol?.es_rol_tecnico === true ||
    rol?.es_rol_tecnico === 1 ||
    rol?.es_rol_tecnico === "1"
  );
}

function estaHabilitado(valor) {
  return valor === true || valor === 1 || valor === "1";
}

function normalizarTexto(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function esColaboradorTecnico(colaborador) {
  const estado = normalizarTexto(colaborador?.estado_colaborador);
  const departamento = normalizarTexto(colaborador?.departamento);

  return (
    estado === "activo" &&
    departamento === DEPARTAMENTO_TECNICO
  );
}

function tieneAccesoClaves(valor) {
  return valor === true || valor === 1 || valor === "1";
}

function formatoFecha(valor) {
  if (!valor) return "Sin fecha";

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return String(valor);
  }

  return fecha.toLocaleString("es-MX", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function nombreCompleto(usuario) {
  return `${usuario?.nombre || ""} ${usuario?.apellidos || ""}`.trim();
}

function Usuarios({
  usuarios = [],
  setUsuarios,
  roles = [],
  colaboradores = []
}) {
  const [formulario, setFormulario] = useState({
    id_colaborador: "",
    nombre_usuario: "",
    contrasena: "",
    id_rol: "",
    ver_claves_licencia: false
  });

  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [historial, setHistorial] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");

  const rolesTecnicos = roles.filter(
    (rol) =>
      estaHabilitado(rol.habilitado) &&
      esRolTecnico(rol) &&
      !esRolAdministrador(rol)
  );

  const colaboradoresTecnicos = colaboradores.filter(
    esColaboradorTecnico
  );

  const cambiar = (e) => {
    const { name, value, type, checked } = e.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const nuevo = () => {
    setEditando(null);
    setError("");

    setFormulario({
      id_colaborador: "",
      nombre_usuario: "",
      contrasena: "",
      id_rol: "",
      ver_claves_licencia: false
    });

    setAbierto(true);
  };

  const editar = (usuario) => {
    if (
      usuario.protegido ||
      String(usuario.rol || "").trim().toLowerCase() === "administrador"
    ) {
      return;
    }

    setEditando(usuario.id_usuario);
    setError("");

    setFormulario({
      id_colaborador: String(usuario.id_colaborador || ""),
      nombre_usuario: usuario.usuario || "",
      contrasena: "",
      id_rol: String(usuario.rolId || usuario.id_rol || ""),
      ver_claves_licencia: tieneAccesoClaves(
        usuario.ver_claves_licencia
      )
    });

    setAbierto(true);
  };

  const cerrar = () => {
    if (guardando) return;

    setAbierto(false);
    setEditando(null);
    setError("");
  };

  const guardar = async (e) => {
    e.preventDefault();
    setError("");

    if (guardando) return;

    const rol = rolesTecnicos.find(
      (r) =>
        String(obtenerIdRol(r)) === String(formulario.id_rol)
    );

    if (!rol) {
      setError("Selecciona un rol técnico habilitado.");
      return;
    }

    if (!editando) {
      const colaborador = colaboradoresTecnicos.find(
        (c) =>
          String(c.id_colaborador) ===
          String(formulario.id_colaborador)
      );

      if (!colaborador) {
        setError(
          "Selecciona un colaborador activo de Tecnologías de la Información."
        );
        return;
      }

      const nombreUsuario = formulario.nombre_usuario.trim();

      if (!nombreUsuario) {
        setError("Escribe el nombre de usuario.");
        return;
      }

      if (nombreUsuario.length > 50) {
        setError("El nombre de usuario no puede superar 50 caracteres.");
        return;
      }

      if (!formulario.contrasena || formulario.contrasena.length < 10) {
        setError(
          "La contraseña inicial debe tener al menos 10 caracteres."
        );
        return;
      }
    }

    if (
      formulario.contrasena &&
      formulario.contrasena.length < 10
    ) {
      setError("La contraseña debe tener al menos 10 caracteres.");
      return;
    }

    try {
      setGuardando(true);

      const datos = {
        id_rol: Number(formulario.id_rol),
        ver_claves_licencia: formulario.ver_claves_licencia
      };

      if (editando) {
        await actualizarUsuario(editando, {
          ...datos,
          contrasena: formulario.contrasena || undefined
        });
      } else {
        await crearUsuario({
          id_colaborador: Number(formulario.id_colaborador),
          nombre_usuario: formulario.nombre_usuario.trim(),
          contrasena: formulario.contrasena,
          ...datos
        });
      }

      const respuesta = await obtenerUsuarios();

      if (typeof setUsuarios === "function") {
        setUsuarios(respuesta);
      }

      setAbierto(false);
      setEditando(null);
      setError("");
    } catch (err) {
      setError(
        err?.message ||
        "No fue posible guardar la cuenta de usuario."
      );
    } finally {
      setGuardando(false);
    }
  };

  const abrirHistorial = async (usuario) => {
    setHistorialAbierto(true);
    setHistorial(null);
    setErrorHistorial("");
    setCargandoHistorial(true);

    try {
      const respuesta = await obtenerHistorialUsuario(
        usuario.id_usuario
      );

      setHistorial(respuesta);
    } catch (err) {
      setErrorHistorial(
        err?.message ||
        "No fue posible consultar el expediente del técnico."
      );
    } finally {
      setCargandoHistorial(false);
    }
  };

  const cerrarHistorial = () => {
    if (cargandoHistorial) return;

    setHistorialAbierto(false);
    setHistorial(null);
    setErrorHistorial("");
  };

  const filtrados = usuarios.filter((usuario) =>
    `${usuario.nombre || ""} ${
      usuario.apellidos || ""
    } ${usuario.usuario || ""} ${
      usuario.rol || ""
    } ${usuario.departamento || ""}`
      .toLowerCase()
      .includes(busqueda.toLowerCase().trim())
  );

  return (
    <section className="usuarios-container">
      <header className="usuarios-encabezado">
        <div>
          <h2>Administración de usuarios</h2>
          <p>
            Las cuentas se vinculan a colaboradores existentes;
            los colaboradores no reciben acceso automáticamente.
          </p>
        </div>

        <div className="usuarios-total">
          <span>Usuarios registrados</span>
          <strong>{usuarios.length}</strong>
        </div>
      </header>

      <div className="usuarios-barra">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar usuario..."
          aria-label="Buscar usuarios"
        />

        <button
          type="button"
          className="usuarios-btn-crear"
          onClick={nuevo}
        >
          + Crear cuenta
        </button>
      </div>

      <div className="usuarios-lista">
        <div className="usuarios-tabla-contenedor">
          <table className="usuarios-tabla">
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Departamento</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acceso a claves</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {filtrados.map((u) => {
                const esAdministrador =
                  u.protegido ||
                  String(u.rol || "").trim().toLowerCase() === "administrador";

                const activo =
                  String(u.estado || "").trim().toLowerCase() === "activo";

                return (
                  <tr key={u.id_usuario}>
                    <td>
                      {u.nombre} {u.apellidos}
                    </td>

                    <td>{u.usuario}</td>
                    <td>{u.correo || "—"}</td>
                    <td>{u.departamento || "—"}</td>
                    <td>{u.rol || "Sin rol"}</td>

                    <td>
                      <span
                        className={`usuarios-estado ${
                          activo ? "activo" : "inactivo"
                        }`}
                      >
                        {u.estado || "Sin estado"}
                      </span>
                    </td>

                    <td>
                      {esAdministrador
                        ? "Acceso automático"
                        : tieneAccesoClaves(u.ver_claves_licencia)
                          ? "Autorizado"
                          : "No autorizado"}
                    </td>

                    <td>
                      <div className="usuarios-acciones">
                        {!esAdministrador && (
                          <>
                            <button
                              type="button"
                              className="usuarios-btn-estado"
                              onClick={() => editar(u)}
                            >
                              Administrar
                            </button>

                            <button
                              type="button"
                              className="usuarios-btn-historial"
                              onClick={() => abrirHistorial(u)}
                            >
                              Ver historial
                            </button>
                          </>
                        )}

                        {esAdministrador && (
                          <span className="usuarios-protegido">
                            Cuenta protegida
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!filtrados.length && (
                <tr>
                  <td colSpan="8" className="usuarios-vacio">
                    {busqueda.trim()
                      ? "No se encontraron usuarios con esa búsqueda."
                      : "No hay cuentas registradas o no tienes permiso para consultarlas."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {abierto && (
        <div className="usuarios-modal-fondo">
          <div
            className="usuarios-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usuarios-modal-titulo"
          >
            <form
              onSubmit={guardar}
              className="usuarios-modal-contenido"
            >
              <div className="usuarios-modal-encabezado">
                <div>
                  <h3 id="usuarios-modal-titulo">
                    {editando
                      ? "Actualizar cuenta"
                      : "Crear cuenta para técnico"}
                  </h3>

                  <p>
                    {editando
                      ? "Actualiza el rol, los permisos o las credenciales. La baja de cuentas se gestiona por separado."
                      : "Registra una cuenta para un colaborador activo de Tecnologías de la Información."}
                  </p>
                </div>

                <button
                  type="button"
                  className="usuarios-modal-cerrar"
                  onClick={cerrar}
                  disabled={guardando}
                  aria-label="Cerrar ventana"
                >
                  ×
                </button>
              </div>

              <div className="usuarios-formulario-grid">
                {!editando && (
                  <label className="usuarios-campo">
                    <span>Colaborador técnico</span>

                    <select
                      name="id_colaborador"
                      value={formulario.id_colaborador}
                      onChange={cambiar}
                      required
                    >
                      <option value="">
                        Selecciona colaborador
                      </option>

                      {colaboradoresTecnicos.map((c) => (
                        <option
                          key={c.id_colaborador}
                          value={c.id_colaborador}
                        >
                          {c.nombre} {c.apellidos}
                        </option>
                      ))}
                    </select>

                    {!colaboradoresTecnicos.length && (
                      <small>
                        No hay colaboradores activos disponibles
                        en Tecnologías de la Información.
                      </small>
                    )}
                  </label>
                )}

                <label className="usuarios-campo">
                  <span>Nombre de usuario</span>

                  <input
                    name="nombre_usuario"
                    value={formulario.nombre_usuario}
                    onChange={cambiar}
                    required
                    disabled={Boolean(editando)}
                    maxLength={50}
                    autoComplete="username"
                  />
                </label>

                <label className="usuarios-campo">
                  <span>
                    {editando
                      ? "Nueva contraseña (opcional)"
                      : "Contraseña inicial"}
                  </span>

                  <input
                    type="password"
                    name="contrasena"
                    value={formulario.contrasena}
                    onChange={cambiar}
                    minLength={10}
                    required={!editando}
                    autoComplete="new-password"
                  />

                  <small>
                    Debe contener al menos 10 caracteres.
                  </small>
                </label>

                <label className="usuarios-campo">
                  <span>Rol técnico</span>

                  <select
                    name="id_rol"
                    value={formulario.id_rol}
                    onChange={cambiar}
                    required
                  >
                    <option value="">
                      Selecciona un rol
                    </option>

                    {rolesTecnicos.map((r) => (
                      <option
                        key={obtenerIdRol(r)}
                        value={obtenerIdRol(r)}
                      >
                        {r.nombre}
                      </option>
                    ))}
                  </select>

                  {!rolesTecnicos.length && (
                    <small>
                      No hay roles técnicos habilitados disponibles.
                    </small>
                  )}
                </label>
              </div>

              <div className="usuarios-permiso-claves">
                <label>
                  <input
                    type="checkbox"
                    name="ver_claves_licencia"
                    checked={formulario.ver_claves_licencia}
                    onChange={cambiar}
                  />

                  <span>
                    Autorizar visualización de claves de licencia
                  </span>
                </label>

                <small>
                  Permite consultar las claves descifradas de las
                  instalaciones de software. Esta autorización es
                  independiente de los permisos de consulta del módulo.
                </small>
              </div>

              {error && (
                <p className="usuarios-error" role="alert">
                  {error}
                </p>
              )}

              <div className="usuarios-modal-pie">
                <button
                  type="button"
                  className="usuarios-btn-cancelar"
                  onClick={cerrar}
                  disabled={guardando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="usuarios-btn-guardar"
                  disabled={guardando}
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {historialAbierto && (
        <div className="usuarios-modal-fondo">
          <section
            className="usuarios-historial-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usuarios-historial-titulo"
          >
            <header className="usuarios-modal-encabezado">
              <div>
                <h3 id="usuarios-historial-titulo">
                  Expediente histórico del técnico
                </h3>
                <p>
                  Consulta de solo lectura de la cuenta y sus actividades.
                </p>
              </div>

              <button
                type="button"
                className="usuarios-modal-cerrar"
                onClick={cerrarHistorial}
                disabled={cargandoHistorial}
                aria-label="Cerrar expediente"
              >
                ×
              </button>
            </header>

            <div className="usuarios-historial-contenido">
              {cargandoHistorial && (
                <p className="usuarios-historial-mensaje">
                  Consultando expediente...
                </p>
              )}

              {errorHistorial && (
                <p className="usuarios-error" role="alert">
                  {errorHistorial}
                </p>
              )}

              {historial && (
                <>
                  <section className="usuarios-historial-seccion">
                    <h4>Datos de la cuenta</h4>

                    <div className="usuarios-historial-datos">
                      <div>
                        <span>Nombre</span>
                        <strong>{nombreCompleto(historial.usuario) || "—"}</strong>
                      </div>

                      <div>
                        <span>Usuario</span>
                        <strong>{historial.usuario?.nombre_usuario || "—"}</strong>
                      </div>

                      <div>
                        <span>Correo</span>
                        <strong>{historial.usuario?.correo || "—"}</strong>
                      </div>

                      <div>
                        <span>Departamento</span>
                        <strong>{historial.usuario?.departamento || "—"}</strong>
                      </div>

                      <div>
                        <span>Estado de la cuenta</span>
                        <strong>{historial.usuario?.estado_usuario || "—"}</strong>
                      </div>

                      <div>
                        <span>Estado del colaborador</span>
                        <strong>{historial.usuario?.estado_colaborador || "—"}</strong>
                      </div>

                      <div>
                        <span>Fecha de creación</span>
                        <strong>{formatoFecha(historial.usuario?.fecha_creacion)}</strong>
                      </div>

                      <div>
                        <span>Último acceso</span>
                        <strong>{formatoFecha(historial.usuario?.ultimo_acceso)}</strong>
                      </div>
                    </div>
                  </section>

                  <section className="usuarios-historial-seccion">
                    <h4>Historial de roles</h4>

                    {historial.roles?.length ? (
                      <div className="usuarios-historial-lista">
                        {historial.roles.map((rol, indice) => (
                          <article
                            className="usuarios-historial-registro"
                            key={`${rol.rol}-${rol.fecha_asignacion}-${indice}`}
                          >
                            <div className="usuarios-historial-registro-cabecera">
                              <strong>{rol.rol || "Rol sin nombre"}</strong>
                              <span>{rol.estado_asignacion || "Sin estado"}</span>
                            </div>

                            <p>
                              Asignación: {formatoFecha(rol.fecha_asignacion)}
                            </p>

                            <p>
                              Finalización: {formatoFecha(rol.fecha_finalizacion)}
                            </p>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="usuarios-historial-vacio">
                        No hay registros de roles para mostrar.
                      </p>
                    )}
                  </section>

                  <section className="usuarios-historial-seccion">
                    <h4>Permisos registrados</h4>

                    <p className="usuarios-historial-nota">
                      Se muestran los registros de permisos que conserva
                      actualmente el sistema.
                    </p>

                    {historial.permisos?.length ? (
                      <div className="usuarios-historial-lista">
                        {historial.permisos.map((permiso, indice) => (
                          <article
                            className="usuarios-historial-registro"
                            key={`${permiso.permiso}-${permiso.fecha_asignacion}-${indice}`}
                          >
                            <div className="usuarios-historial-registro-cabecera">
                              <strong>{permiso.permiso}</strong>
                              <span>
                                {tieneAccesoClaves(permiso.autorizado)
                                  ? "Autorizado"
                                  : "No autorizado"}
                              </span>
                            </div>

                            <p>
                              Asignación: {formatoFecha(permiso.fecha_asignacion)}
                            </p>

                            <p>
                              Asignado por: {permiso.usuario_asignador || "No identificado"}
                            </p>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="usuarios-historial-vacio">
                        No hay permisos individuales registrados.
                      </p>
                    )}
                  </section>

                  <section className="usuarios-historial-seccion">
                    <h4>
                      Actividades y movimientos
                      <span className="usuarios-historial-contador">
                        {historial.actividades?.length || 0}
                      </span>
                    </h4>

                    {historial.actividades?.length ? (
                      <div className="usuarios-historial-lista">
                        {historial.actividades.map((actividad, indice) => (
                          <article
                            className="usuarios-historial-registro"
                            key={`${actividad.tabla}-${actividad.id_registro}-${actividad.fecha}-${indice}`}
                          >
                            <div className="usuarios-historial-registro-cabecera">
                              <strong>{actividad.accion || "Actividad"}</strong>
                              <span>{actividad.resultado || "Sin resultado"}</span>
                            </div>

                            <div className="usuarios-historial-metadatos">
                              <span>{formatoFecha(actividad.fecha)}</span>
                              <span>{actividad.modulo || "Sin módulo"}</span>
                            </div>

                            <p className="usuarios-historial-detalle">
                              {actividad.detalle || "Sin detalle disponible."}
                            </p>

                            <div className="usuarios-historial-referencia">
                              <span>Tabla: {actividad.tabla || "—"}</span>
                              <span>Registro: {actividad.id_registro ?? "—"}</span>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="usuarios-historial-vacio">
                        No hay actividades atribuibles a este técnico.
                      </p>
                    )}
                  </section>
                </>
              )}
            </div>

            <footer className="usuarios-modal-pie">
              <button
                type="button"
                className="usuarios-btn-cancelar"
                onClick={cerrarHistorial}
                disabled={cargandoHistorial}
              >
                Cerrar expediente
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

export default Usuarios;
