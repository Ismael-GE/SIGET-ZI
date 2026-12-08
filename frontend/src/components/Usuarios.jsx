
import { useState } from "react";
import {
  crearUsuario,
  actualizarUsuario,
  obtenerUsuarios
} from "../services/administracionService";
import "./Usuarios.css";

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
    setEditando(usuario.id_usuario);
    setError("");

    setFormulario({
      id_colaborador: String(usuario.id_colaborador),
      nombre_usuario: usuario.usuario || "",
      contrasena: "",
      id_rol: String(usuario.rolId || ""),
      estado_usuario: usuario.estado || "Activo",
      ver_claves_licencia: Boolean(usuario.ver_claves_licencia)
    });

    setAbierto(true);
  };

  const guardar = async (e) => {
    e.preventDefault();
    setError("");

    try {
      if (editando) {
        await actualizarUsuario(editando, {
          id_rol: formulario.id_rol,
          estado_usuario: formulario.estado_usuario,
          contrasena: formulario.contrasena || undefined,
          ...(esAdministradorSeleccionado
  ? {}
  : { ver_claves_licencia: formulario.ver_claves_licencia })
        });
      } else {
        await crearUsuario({
          id_colaborador: Number(formulario.id_colaborador),
          nombre_usuario: formulario.nombre_usuario,
          contrasena: formulario.contrasena,
          id_rol: Number(formulario.id_rol),
          ...(esAdministradorSeleccionado
  ? {}
  : { ver_claves_licencia: formulario.ver_claves_licencia })
        });
      }

      const respuesta = await obtenerUsuarios();
      setUsuarios(respuesta);
      setAbierto(false);
    } catch (err) {
      setError(err.message);
    }
  };

	  const filtrados = usuarios.filter((u) =>
    `${u.nombre || ""} ${u.apellidos || ""} ${u.usuario || ""} ${u.rol || ""}`
      .toLowerCase()
      .includes(busqueda.toLowerCase())
  );

  const esAdministradorSeleccionado = roles.some(
    (r) =>
      String(r.id) === String(formulario.id_rol) &&
      r.nombre === "Administrador"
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
              {filtrados.map((u) => (
                <tr key={u.id_usuario}>
                  <td>{u.nombre} {u.apellidos}</td>
                  <td>{u.usuario}</td>
                  <td>{u.correo || "—"}</td>
                  <td>{u.departamento || "—"}</td>
                  <td>{u.rol || "Sin rol"}</td>
                  <td>{u.estado}</td>
                  <td>
                    {u.rol === "Administrador"
                      ? "Acceso automático"
                      : u.ver_claves_licencia
                        ? "Autorizado"
                        : "No autorizado"}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="usuarios-btn-estado"
                      onClick={() => editar(u)}
                    >
                      Administrar
                    </button>
                  </td>
                </tr>
              ))}

              {!filtrados.length && (
                <tr>
                  <td colSpan="8">
                    No hay cuentas registradas o no tienes permiso para consultarlas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {abierto && (
        <div className="usuarios-modal-fondo">
          <div className="usuarios-modal">
            <form
              onSubmit={guardar}
              className="usuarios-modal-contenido"
            >
              <h3>
                {editando
                  ? "Actualizar cuenta"
                  : "Crear cuenta para técnico"}
              </h3>

              {!editando && (
                <label>
                  Colaborador técnico
                  <select
                    name="id_colaborador"
                    value={formulario.id_colaborador}
                    onChange={cambiar}
                    required
                  >
                    <option value="">Selecciona colaborador</option>

                    {colaboradores
                      .filter(
                        (c) =>
                          String(c.estado_colaborador || "").toLowerCase() === "activo"
                      )
                      .map((c) => (
                        <option
                          key={c.id_colaborador}
                          value={c.id_colaborador}
                        >
                          {c.numero_empleado} · {c.nombre} {c.apellidos}
                        </option>
                      ))}
                  </select>
                </label>
              )}

              <label>
                Nombre de usuario
                <input
                  name="nombre_usuario"
                  value={formulario.nombre_usuario}
                  onChange={cambiar}
                  required
                  disabled={Boolean(editando)}
                />
              </label>

              <label>
                {editando
                  ? "Nueva contraseña (opcional)"
                  : "Contraseña inicial"}

                <input
                  type="password"
                  name="contrasena"
                  value={formulario.contrasena}
                  onChange={cambiar}
                  minLength="10"
                  required={!editando}
                  autoComplete="new-password"
                />
              </label>

              <label>
                Rol
                <select
                  name="id_rol"
                  value={formulario.id_rol}
                  onChange={cambiar}
                  required
                >
                  <option value="">Selecciona un rol</option>

                  {roles
                    .filter((r) => r.habilitado)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nombre}
                      </option>
                    ))}
                </select>
              </label>

              {editando && (
                <label>
                  Estado
                  <select
                    name="estado_usuario"
                    value={formulario.estado_usuario}
                    onChange={cambiar}
                  >
                    <option>Activo</option>
                    <option>Inactivo</option>
                  </select>
                </label>
              )}

             {esAdministradorSeleccionado ? (
  <div className="usuarios-permiso-claves">
    <strong>Acceso automático por ser administrador</strong>
    <small>
      El administrador siempre puede visualizar las claves de licencia.
      Este acceso no depende del permiso individual.
    </small>
  </div>
) : (
  <div className="usuarios-permiso-claves">
    <label>
      <input
        type="checkbox"
        name="ver_claves_licencia"
        checked={formulario.ver_claves_licencia}
        onChange={cambiar}
      />
      Autorizar visualización de claves de licencia
    </label>

    <small>
      Permite consultar las claves descifradas de las instalaciones
      de software.
    </small>
  </div>
)}

              {error && <p role="alert">{error}</p>}

              <div>
                <button type="submit">Guardar</button>
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                >
                  Cancelar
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
