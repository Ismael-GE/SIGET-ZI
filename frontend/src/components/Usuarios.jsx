
import { useState } from "react";
import {
  crearUsuario,
  actualizarUsuario,
  obtenerUsuarios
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
  const estado = normalizarTexto(
    colaborador?.estado_colaborador
  );

  const departamento = normalizarTexto(
    colaborador?.departamento
  );

  return (
    estado === "activo" &&
    departamento === DEPARTAMENTO_TECNICO
  );
}

function tieneAccesoClaves(valor) {
  return (
    valor === true ||
    valor === 1 ||
    valor === "1"
  );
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
    estado_usuario: "Activo",
    ver_claves_licencia: false
  });

  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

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
      estado_usuario: "Activo",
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
      estado_usuario: usuario.estado || "Activo",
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
        String(obtenerIdRol(r)) ===
        String(formulario.id_rol)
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
          "Selecciona un colaborador activo de Soporte e Infraestructura."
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
      setError(
        "La contraseña debe tener al menos 10 caracteres."
      );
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
          estado_usuario: formulario.estado_usuario,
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
                      {esAdministrador ? (
                        <span className="usuarios-protegido">
                          Cuenta protegida
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="usuarios-btn-estado"
                          onClick={() => editar(u)}
                        >
                          Administrar
                        </button>
                      )}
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
                      ? "Actualiza el rol, estado o credenciales de la cuenta."
                      : "Registra una cuenta para un colaborador activo de Soporte e Infraestructura."}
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
                        en Soporte e Infraestructura.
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

                {editando && (
                  <label className="usuarios-campo">
                    <span>Estado de la cuenta</span>

                    <select
                      name="estado_usuario"
                      value={formulario.estado_usuario}
                      onChange={cambiar}
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                    </select>
                  </label>
                )}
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
    </section>
  );
}

export default Usuarios;
