
import { useState } from "react";
import "./Colaboradores.css";

function Colaboradores({ colaboradores = [], setColaboradores }) {
  const formularioInicial = {
    departamento: "",
    numero_empleado: "",
    nombre: "",
    apellidos: "",
    correo: "",
    puesto: "",
    telefono: "",
    estado_colaborador: "Activo",
  };

  const [formulario, setFormulario] = useState(formularioInicial);
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [colaboradorEditando, setColaboradorEditando] = useState(null);

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const limpiarFormulario = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setColaboradorEditando(null);
    setMostrarFormulario(false);
  };

  const abrirNuevoColaborador = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setColaboradorEditando(null);
    setMostrarFormulario(true);
  };

  const guardarColaborador = (e) => {
    e.preventDefault();

    if (
      !formulario.numero_empleado.trim() ||
      !formulario.nombre.trim() ||
      !formulario.apellidos.trim()
    ) {
      alert("Completa el número de empleado, nombre y apellidos.");
      return;
    }

    const numeroDuplicado = colaboradores.some(
      (colaborador) =>
        String(colaborador.numero_empleado).toLowerCase() ===
          formulario.numero_empleado.trim().toLowerCase() &&
        colaborador.id_colaborador !== colaboradorEditando
    );

    if (numeroDuplicado) {
      alert("Ya existe un colaborador con ese número de empleado.");
      return;
    }

    const datosColaborador = {
      ...formulario,
      departamento: formulario.departamento.trim(),
    };

    if (modoEdicion) {
      setColaboradores((anteriores) =>
        anteriores.map((colaborador) =>
          colaborador.id_colaborador === colaboradorEditando
            ? {
                ...datosColaborador,
                id_colaborador: colaboradorEditando,
              }
            : colaborador
        )
      );

      alert("Colaborador actualizado correctamente.");
    } else {
      const nuevoColaborador = {
        ...datosColaborador,
        id_colaborador: Date.now(),
      };

      setColaboradores((anteriores) => [
        ...anteriores,
        nuevoColaborador,
      ]);

      alert("Colaborador registrado correctamente.");
    }

    limpiarFormulario();
  };

  const editarColaborador = (colaborador) => {
    setFormulario({
      departamento: colaborador.departamento || "",
      numero_empleado: colaborador.numero_empleado || "",
      nombre: colaborador.nombre || "",
      apellidos: colaborador.apellidos || "",
      correo: colaborador.correo || "",
      puesto: colaborador.puesto || "",
      telefono: colaborador.telefono || "",
      estado_colaborador: colaborador.estado_colaborador || "Activo",
    });

    setColaboradorEditando(colaborador.id_colaborador);
    setModoEdicion(true);
    setMostrarFormulario(true);
  };

  const eliminarColaborador = (id) => {
    const confirmar = window.confirm(
      "¿Estás seguro de que deseas eliminar este colaborador?"
    );

    if (!confirmar) return;

    setColaboradores((anteriores) =>
      anteriores.filter(
        (colaborador) => colaborador.id_colaborador !== id
      )
    );
  };

  const colaboradoresFiltrados = colaboradores.filter((colaborador) =>
    [
      colaborador.numero_empleado,
      colaborador.nombre,
      colaborador.apellidos,
      colaborador.departamento,
      colaborador.correo,
      colaborador.puesto,
    ]
      .join(" ")
      .toLowerCase()
      .includes(busqueda.toLowerCase())
  );

  return (
    <section className="colaboradores-container">
      <div className="colaboradores-header">
        <div>
          <span className="colaboradores-etiqueta">
            GESTIÓN DE PERSONAL
          </span>
          <h2>Colaboradores</h2>
          <p>
            Administra la información del personal de la organización.
          </p>
        </div>

        <button
          type="button"
          className="colaboradores-btn-principal"
          onClick={abrirNuevoColaborador}
        >
          <span>+</span> Nuevo colaborador
        </button>
      </div>

      <div className="colaboradores-resumen">
        <div className="colaboradores-resumen-icono">♙</div>
        <div>
          <span>Total de colaboradores</span>
          <strong>{colaboradores.length}</strong>
        </div>
      </div>

      <div className="colaboradores-listado">
        <div className="colaboradores-listado-header">
          <div>
            <h3>Directorio de colaboradores</h3>
            <p>Consulta y administra los registros del personal.</p>
          </div>

          <div className="colaboradores-busqueda">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Buscar colaborador..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
        </div>

        <div className="colaboradores-tabla-contenedor">
          <table className="colaboradores-tabla">
            <thead>
              <tr>
                <th>No. empleado</th>
                <th>Nombre completo</th>
                <th>Departamento</th>
                <th>Correo</th>
                <th>Puesto</th>
                <th>Teléfono</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {colaboradoresFiltrados.length > 0 ? (
                colaboradoresFiltrados.map((colaborador) => (
                  <tr key={colaborador.id_colaborador}>
                    <td>
                      <strong className="colaborador-numero">
                        {colaborador.numero_empleado}
                      </strong>
                    </td>

                    <td>
                      <div className="colaborador-identidad">
                        <span className="colaborador-avatar">
                          {colaborador.nombre?.charAt(0).toUpperCase()}
                        </span>
                        <strong>
                          {colaborador.nombre} {colaborador.apellidos}
                        </strong>
                      </div>
                    </td>

                    <td>{colaborador.departamento || "—"}</td>
                    <td>{colaborador.correo || "—"}</td>
                    <td>{colaborador.puesto || "—"}</td>
                    <td>{colaborador.telefono || "—"}</td>

                    <td>
                      <span
                        className={
                          colaborador.estado_colaborador === "Activo"
                            ? "colaborador-estado activo"
                            : "colaborador-estado inactivo"
                        }
                      >
                        {colaborador.estado_colaborador}
                      </span>
                    </td>

                    <td>
                      <div className="colaborador-acciones-tabla">
                        <button
                          type="button"
                          className="colaborador-btn-editar"
                          onClick={() => editarColaborador(colaborador)}
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          className="colaborador-btn-eliminar"
                          onClick={() =>
                            eliminarColaborador(colaborador.id_colaborador)
                          }
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="colaboradores-vacio">
                    <span>♙</span>
                    <strong>No se encontraron colaboradores</strong>
                    <p>
                      No hay registros que coincidan con tu búsqueda.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="colaboradores-pie-listado">
          Mostrando {colaboradoresFiltrados.length} de {colaboradores.length} colaboradores
        </div>
      </div>

      {mostrarFormulario && (
        <div
          className="colaboradores-modal-fondo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              limpiarFormulario();
            }
          }}
        >
          <div
            className="colaboradores-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-colaborador"
          >
            <div className="colaboradores-modal-header">
              <div>
                <span className="colaboradores-modal-etiqueta">
                  GESTIÓN DE PERSONAL
                </span>

                <h2 id="titulo-modal-colaborador">
                  {modoEdicion ? "Editar colaborador" : "Nuevo colaborador"}
                </h2>

                <p>
                  {modoEdicion
                    ? "Actualiza la información del colaborador."
                    : "Completa los datos para registrar un nuevo colaborador."}
                </p>
              </div>

              <button
                type="button"
                className="colaboradores-modal-cerrar"
                onClick={limpiarFormulario}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarColaborador}>
              <div className="colaboradores-modal-contenido">
                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">01</span>
                    <div>
                      <h3>Identificación personal</h3>
                      <p>Datos principales del colaborador.</p>
                    </div>
                  </div>

                  <div className="colaboradores-grid">
                    <div className="colaborador-campo">
                      <label htmlFor="numero_empleado">
                        Número de empleado *
                      </label>
                      <input
                        id="numero_empleado"
                        type="text"
                        name="numero_empleado"
                        value={formulario.numero_empleado}
                        onChange={manejarCambio}
                        placeholder="Ej. EMP-001"
                        required
                      />
                    </div>

                    <div className="colaborador-campo">
                      <label htmlFor="estado_colaborador">
                        Estado del colaborador
                      </label>
                      <select
                        id="estado_colaborador"
                        name="estado_colaborador"
                        value={formulario.estado_colaborador}
                        onChange={manejarCambio}
                      >
                        <option value="Activo">Activo</option>
                        <option value="Inactivo">Inactivo</option>
                      </select>
                    </div>

                    <div className="colaborador-campo">
                      <label htmlFor="nombre">Nombre *</label>
                      <input
                        id="nombre"
                        type="text"
                        name="nombre"
                        value={formulario.nombre}
                        onChange={manejarCambio}
                        placeholder="Nombre(s)"
                        required
                      />
                    </div>

                    <div className="colaborador-campo">
                      <label htmlFor="apellidos">Apellidos *</label>
                      <input
                        id="apellidos"
                        type="text"
                        name="apellidos"
                        value={formulario.apellidos}
                        onChange={manejarCambio}
                        placeholder="Apellidos"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="colaboradores-separador"></div>

                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">02</span>
                    <div>
                      <h3>Información laboral</h3>
                      <p>Datos relacionados con su puesto de trabajo.</p>
                    </div>
                  </div>

                  <div className="colaboradores-grid">
                    <div className="colaborador-campo">
                      <label htmlFor="departamento">Departamento</label>
                      <input
                        id="departamento"
                        type="text"
                        name="departamento"
                        value={formulario.departamento}
                        onChange={manejarCambio}
                        placeholder="Escribe el departamento"
                      />
                    </div>

                    <div className="colaborador-campo">
                      <label htmlFor="puesto">Puesto</label>
                      <input
                        id="puesto"
                        type="text"
                        name="puesto"
                        value={formulario.puesto}
                        onChange={manejarCambio}
                        placeholder="Puesto de trabajo"
                      />
                    </div>
                  </div>
                </div>

                <div className="colaboradores-separador"></div>

                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">03</span>
                    <div>
                      <h3>Información de contacto</h3>
                      <p>Medios de contacto del colaborador.</p>
                    </div>
                  </div>

                  <div className="colaboradores-grid">
                    <div className="colaborador-campo">
                      <label htmlFor="correo">Correo electrónico</label>
                      <input
                        id="correo"
                        type="email"
                        name="correo"
                        value={formulario.correo}
                        onChange={manejarCambio}
                        placeholder="correo@empresa.com"
                      />
                    </div>

                    <div className="colaborador-campo">
                      <label htmlFor="telefono">Teléfono</label>
                      <input
                        id="telefono"
                        type="tel"
                        name="telefono"
                        value={formulario.telefono}
                        onChange={manejarCambio}
                        placeholder="Número telefónico"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="colaboradores-modal-pie">
                <button
                  type="button"
                  className="colaboradores-btn-secundario"
                  onClick={limpiarFormulario}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="colaboradores-btn-principal"
                >
                  {modoEdicion ? "Guardar cambios" : "Guardar colaborador"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Colaboradores;
