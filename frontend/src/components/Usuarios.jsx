
import { useState } from "react";
import "./Usuarios.css";

const formularioInicial = {
  nombre: "",
  usuario: "",
  correo: "",
  departamento: "",
  rolId: "",
};

function Usuarios({ usuarios = [], setUsuarios, roles = [] }) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState(null);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [busqueda, setBusqueda] = useState("");

  // Busca el rol seleccionado por su identificador.
  const rolSeleccionado = roles.find(
    (rol) => String(rol.id) === String(formulario.rolId)
  );

  // Actualiza los campos del formulario.
  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  // Abre el formulario para crear un usuario.
  const abrirModal = () => {
    const rolPredeterminado =
      roles.find((rol) => rol.nombre === "Empleado") || roles[0];

    setModoEdicion(false);
    setUsuarioEditando(null);

    setFormulario({
      ...formularioInicial,
      rolId: rolPredeterminado ? String(rolPredeterminado.id) : "",
    });

    setModalAbierto(true);
  };

  // Abre el formulario para editar un usuario.
  const abrirEdicion = (usuario) => {
    // Compatibilidad con usuarios anteriores que guardaban solamente el nombre del rol.
    const rolActual =
      roles.find(
        (rol) => String(rol.id) === String(usuario.rolId)
      ) || roles.find((rol) => rol.nombre === usuario.rol);

    setModoEdicion(true);
    setUsuarioEditando(usuario.id);

    setFormulario({
      nombre: usuario.nombre || "",
      usuario: usuario.usuario || "",
      correo: usuario.correo || "",
      departamento: usuario.departamento || "",
      rolId: rolActual ? String(rolActual.id) : "",
    });

    setModalAbierto(true);
  };

  // Cierra y limpia el formulario.
  const cerrarModal = () => {
    setModalAbierto(false);
    setModoEdicion(false);
    setUsuarioEditando(null);
    setFormulario(formularioInicial);
  };

  // Registra un usuario nuevo o actualiza uno existente.
  const registrarUsuario = (e) => {
    e.preventDefault();

    if (
      !formulario.nombre.trim() ||
      !formulario.usuario.trim() ||
      !formulario.correo.trim()
    ) {
      alert("Completa los campos obligatorios.");
      return;
    }

    if (!rolSeleccionado) {
      alert("Selecciona un rol válido.");
      return;
    }

    const existe = usuarios.some(
      (item) =>
        item.usuario?.toLowerCase() ===
          formulario.usuario.trim().toLowerCase() &&
        item.id !== usuarioEditando
    );

    if (existe) {
      alert("Ese nombre de usuario ya está registrado.");
      return;
    }

    const datosActualizados = {
      nombre: formulario.nombre.trim(),
      usuario: formulario.usuario.trim(),
      correo: formulario.correo.trim(),
      departamento: formulario.departamento.trim(),
      rolId: rolSeleccionado.id,
      rol: rolSeleccionado.nombre,
    };

    if (modoEdicion) {
      setUsuarios((anteriores) =>
        anteriores.map((item) =>
          item.id === usuarioEditando
            ? { ...item, ...datosActualizados }
            : item
        )
      );

      alert("Usuario actualizado correctamente.");
    } else {
      setUsuarios((anteriores) => [
        ...anteriores,
        {
          id: Date.now(),
          ...datosActualizados,
          estado: "Activo",
        },
      ]);

      alert("Usuario agregado a la sesión actual.");
    }

    cerrarModal();
  };

  // Activa o desactiva una cuenta.
  const cambiarEstado = (id) => {
    setUsuarios((anteriores) =>
      anteriores.map((item) =>
        item.id === id
          ? {
              ...item,
              estado: item.estado === "Activo" ? "Inactivo" : "Activo",
            }
          : item
      )
    );
  };

  // Filtra usuarios por sus datos y por el nombre de su rol.
  const usuariosFiltrados = usuarios.filter((item) => {
    const texto = busqueda.toLowerCase();

    const rolUsuario = roles.find(
      (rol) => String(rol.id) === String(item.rolId)
    );

    const nombreRol = rolUsuario?.nombre || item.rol || "";

    return (
      item.nombre?.toLowerCase().includes(texto) ||
      item.usuario?.toLowerCase().includes(texto) ||
      item.correo?.toLowerCase().includes(texto) ||
      item.departamento?.toLowerCase().includes(texto) ||
      nombreRol.toLowerCase().includes(texto)
    );
  });

  return (
    <section className="usuarios-container">
      <header className="usuarios-encabezado">
        <div>
          <h2>Administración de usuarios</h2>
          <p>Gestiona las cuentas y asigna los roles de SIGET-ZI.</p>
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
          aria-label="Buscar usuario"
        />

        <button
          type="button"
          className="usuarios-btn-crear"
          onClick={abrirModal}
        >
          + Crear usuario
        </button>
      </div>

      <div className="usuarios-lista">
        <div className="usuarios-tabla-contenedor">
          <table className="usuarios-tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Departamento</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {usuariosFiltrados.length > 0 ? (
                usuariosFiltrados.map((item) => {
                  const rolUsuario = roles.find(
                    (rol) => String(rol.id) === String(item.rolId)
                  );

                  return (
                    <tr key={item.id}>
                      <td>{item.nombre}</td>
                      <td>{item.usuario}</td>
                      <td>{item.correo}</td>
                      <td>{item.departamento || "Sin asignar"}</td>
                      <td>{rolUsuario?.nombre || item.rol || "Sin rol"}</td>

                      <td>
                        <span
                          className={`usuarios-estado ${
                            item.estado === "Activo" ? "activo" : "inactivo"
                          }`}
                        >
                          {item.estado}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="usuarios-btn-estado"
                          onClick={() => abrirEdicion(item)}
                        >
                          Editar
                        </button>{" "}

                        <button
                          type="button"
                          className="usuarios-btn-estado"
                          onClick={() => cambiarEstado(item.id)}
                        >
                          {item.estado === "Activo" ? "Desactivar" : "Activar"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="usuarios-vacio">
                    No hay usuarios para mostrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalAbierto && (
        <div
          className="usuarios-modal-fondo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cerrarModal();
          }}
        >
          <section
            className="usuarios-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="usuarios-modal-titulo"
          >
            <header className="usuarios-modal-encabezado">
              <div>
                <h2 id="usuarios-modal-titulo">
                  {modoEdicion ? "Editar usuario" : "Crear usuario"}
                </h2>

                <p>
                  {modoEdicion
                    ? "Modifica los datos de la cuenta."
                    : "Registra una cuenta y asigna un rol."}
                </p>
              </div>

              <button
                type="button"
                className="usuarios-modal-cerrar"
                onClick={cerrarModal}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </header>

            <form onSubmit={registrarUsuario}>
              <div className="usuarios-modal-contenido">
                <h3>Datos del empleado</h3>

                <div className="usuarios-grid">
                  <div className="usuarios-campo">
                    <label htmlFor="usuario-nombre">
                      Nombre completo *
                    </label>

                    <input
                      id="usuario-nombre"
                      name="nombre"
                      value={formulario.nombre}
                      onChange={manejarCambio}
                      placeholder="Nombre del empleado"
                      required
                    />
                  </div>

                  <div className="usuarios-campo">
                    <label htmlFor="usuario-nombre-cuenta">
                      Nombre de usuario *
                    </label>

                    <input
                      id="usuario-nombre-cuenta"
                      name="usuario"
                      value={formulario.usuario}
                      onChange={manejarCambio}
                      placeholder="Usuario para iniciar sesión"
                      required
                    />
                  </div>

                  <div className="usuarios-campo">
                    <label htmlFor="usuario-correo">
                      Correo electrónico *
                    </label>

                    <input
                      id="usuario-correo"
                      name="correo"
                      type="email"
                      value={formulario.correo}
                      onChange={manejarCambio}
                      placeholder="correo@empresa.com"
                      required
                    />
                  </div>

                  <div className="usuarios-campo">
                    <label htmlFor="usuario-departamento">
                      Departamento
                    </label>

                    <input
                      id="usuario-departamento"
                      name="departamento"
                      value={formulario.departamento}
                      onChange={manejarCambio}
                      placeholder="Departamento"
                    />
                  </div>
                </div>

                <div className="usuarios-separador" />

                <h3>Asignación de rol</h3>

                <div className="usuarios-campo">
                  <label htmlFor="usuario-rol">
                    Seleccionar rol *
                  </label>

                  <select
                    id="usuario-rol"
                    name="rolId"
                    value={formulario.rolId}
                    onChange={manejarCambio}
                    required
                  >
                    <option value="">Selecciona un rol</option>

                    {roles
                      .filter((rol) => rol.habilitado !== false)
                      .map((rol) => (
                        <option key={rol.id} value={String(rol.id)}>
                          {rol.nombre}
                        </option>
                      ))}
                  </select>

                  <p className="usuarios-ayuda">
                    El rol determina los permisos y accesos que tendrá este
                    usuario dentro de SIGET-ZI. Para modificar esos permisos,
                    utiliza Administración de roles.
                  </p>
                </div>
              </div>

              <footer className="usuarios-modal-pie">
                <button
                  type="button"
                  className="usuarios-btn-cancelar"
                  onClick={cerrarModal}
                >
                  Cancelar
                </button>

                <button type="submit" className="usuarios-btn-guardar">
                  {modoEdicion ? "Guardar cambios" : "Crear usuario"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

export default Usuarios;
