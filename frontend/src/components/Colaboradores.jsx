
import { useRef, useState } from "react";
import {
  crearColaborador,
  actualizarColaborador,
} from "../services/administracionService";
import { obtenerColaboradores } from "../services/catalogosService";
import "./Colaboradores.css";

function Colaboradores({
  colaboradores = [],
  setColaboradores,
  departamentos = [],
}) {
  const formularioInicial = {
    id_departamento: "",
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
  const [procesando, setProcesando] = useState(false);

  const operacionEnCurso = useRef(false);

  const esActivo = (estado) =>
    String(estado || "").trim().toLowerCase() === "activo";

  // ======================================================
  // RECARGAR LISTADO
  // ======================================================

  const recargarColaboradores = async () => {
    if (typeof setColaboradores !== "function") {
      throw new Error("No está disponible la actualización del listado.");
    }

    const resultado = await obtenerColaboradores();

    setColaboradores(Array.isArray(resultado) ? resultado : []);
  };

  // ======================================================
  // MANEJAR CAMBIOS DEL FORMULARIO
  // ======================================================

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  // ======================================================
  // CERRAR Y LIMPIAR FORMULARIO
  // ======================================================

  const limpiarFormulario = () => {
    if (operacionEnCurso.current) return;

    setFormulario({ ...formularioInicial });
    setModoEdicion(false);
    setColaboradorEditando(null);
    setMostrarFormulario(false);
  };

  // ======================================================
  // ABRIR FORMULARIO NUEVO
  // ======================================================

  const abrirNuevoColaborador = () => {
    if (operacionEnCurso.current) return;

    setFormulario({ ...formularioInicial });
    setModoEdicion(false);
    setColaboradorEditando(null);
    setMostrarFormulario(true);
  };

  // ======================================================
  // VALIDAR FORMULARIO
  // ======================================================

  const validarFormulario = () => {
    const nombre = String(formulario.nombre || "").trim();
    const apellidos = String(formulario.apellidos || "").trim();
    const departamento = String(formulario.id_departamento || "").trim();
    const correo = String(formulario.correo || "").trim();
    const puesto = String(formulario.puesto || "").trim();
    const telefono = String(formulario.telefono || "").trim();
    const estado = String(formulario.estado_colaborador || "").trim();

    if (
      !departamento ||
      !Number.isSafeInteger(Number(departamento)) ||
      Number(departamento) <= 0
    ) {
      return "Selecciona un departamento válido.";
    }

    if (!nombre || !apellidos) {
      return "El nombre y los apellidos son obligatorios.";
    }

    if (nombre.length > 100) {
      return "El nombre no puede superar 100 caracteres.";
    }

    if (apellidos.length > 150) {
      return "Los apellidos no pueden superar 150 caracteres.";
    }

    if (correo.length > 254) {
      return "El correo no puede superar 254 caracteres.";
    }

    if (puesto.length > 100) {
      return "El puesto no puede superar 100 caracteres.";
    }

    if (telefono.length > 30) {
      return "El teléfono no puede superar 30 caracteres.";
    }

    if (!["Activo", "Inactivo"].includes(estado)) {
      return "Selecciona un estado válido.";
    }

    return null;
  };

  // ======================================================
  // GUARDAR COLABORADOR
  // ======================================================

  const guardarColaborador = async (e) => {
    e.preventDefault();

    if (operacionEnCurso.current) return;

    const errorValidacion = validarFormulario();

    if (errorValidacion) {
      alert(errorValidacion);
      return;
    }

    const datosColaborador = {
      id_departamento: Number(formulario.id_departamento),
      nombre: formulario.nombre.trim(),
      apellidos: formulario.apellidos.trim(),
      correo: formulario.correo.trim(),
      puesto: formulario.puesto.trim(),
      telefono: formulario.telefono.trim(),
      estado_colaborador: formulario.estado_colaborador,
    };

    try {
      operacionEnCurso.current = true;
      setProcesando(true);

      if (modoEdicion) {
        await actualizarColaborador(
          colaboradorEditando,
          datosColaborador
        );
      } else {
        await crearColaborador(datosColaborador);
      }

      await recargarColaboradores();

      alert(
        modoEdicion
          ? "Colaborador actualizado correctamente."
          : "Colaborador registrado correctamente."
      );

      setFormulario({ ...formularioInicial });
      setModoEdicion(false);
      setColaboradorEditando(null);
      setMostrarFormulario(false);
    } catch (error) {
      alert(error.message || "No fue posible guardar el colaborador.");
    } finally {
      operacionEnCurso.current = false;
      setProcesando(false);
    }
  };

  // ======================================================
  // EDITAR COLABORADOR
  // ======================================================

  const editarColaborador = (colaborador) => {
    if (operacionEnCurso.current) return;

    setFormulario({
      id_departamento: String(colaborador.id_departamento || ""),
      nombre: colaborador.nombre || "",
      apellidos: colaborador.apellidos || "",
      correo: colaborador.correo || "",
      puesto: colaborador.puesto || "",
      telefono: colaborador.telefono || "",
      estado_colaborador: esActivo(colaborador.estado_colaborador)
        ? "Activo"
        : "Inactivo",
    });

    setColaboradorEditando(colaborador.id_colaborador);
    setModoEdicion(true);
    setMostrarFormulario(true);
  };

  // ======================================================
  // DESACTIVAR COLABORADOR
  // ======================================================

  const eliminarColaborador = async (id) => {
    if (operacionEnCurso.current) return;

    const colaborador = colaboradores.find(
      (item) => String(item.id_colaborador) === String(id)
    );

    if (!colaborador) {
      alert("No se encontró el colaborador seleccionado.");
      return;
    }

    if (!esActivo(colaborador.estado_colaborador)) {
      alert("Este colaborador ya se encuentra inactivo.");
      return;
    }

    const confirmar = window.confirm(
      `¿Deseas desactivar a ${colaborador.nombre} ${colaborador.apellidos}?`
    );

    if (!confirmar) return;

    try {
      operacionEnCurso.current = true;
      setProcesando(true);

      await actualizarColaborador(id, {
        id_departamento: colaborador.id_departamento
          ? Number(colaborador.id_departamento)
          : null,
        nombre: colaborador.nombre,
        apellidos: colaborador.apellidos,
        correo: colaborador.correo || "",
        puesto: colaborador.puesto || "",
        telefono: colaborador.telefono || "",
        estado_colaborador: "Inactivo",
      });

      await recargarColaboradores();

      alert("Colaborador desactivado correctamente.");
    } catch (error) {
      alert(error.message || "No fue posible desactivar el colaborador.");
    } finally {
      operacionEnCurso.current = false;
      setProcesando(false);
    }
  };

  // ======================================================
  // BUSCAR Y FILTRAR COLABORADORES
  // ======================================================

  const colaboradoresLista = Array.isArray(colaboradores)
    ? colaboradores
    : [];

  const departamentosLista = Array.isArray(departamentos)
    ? departamentos
    : [];

  const textoBusqueda = busqueda.trim().toLowerCase();

  const colaboradoresFiltrados = colaboradoresLista.filter(
    (colaborador) => {
      const datos = [
        colaborador.id_colaborador,
        colaborador.nombre,
        colaborador.apellidos,
        colaborador.departamento,
        colaborador.correo,
        colaborador.puesto,
        colaborador.telefono,
        colaborador.estado_colaborador,
      ];

      return datos
        .map((dato) => String(dato ?? ""))
        .join(" ")
        .toLowerCase()
        .includes(textoBusqueda);
    }
  );

  // ======================================================
  // INTERFAZ
  // ======================================================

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
          disabled={procesando}
        >
          <span>+</span> Nuevo colaborador
        </button>
      </div>

      <div className="colaboradores-resumen">
        <div className="colaboradores-resumen-icono">♙</div>

        <div>
          <span>Total de colaboradores</span>
          <strong>{colaboradoresLista.length}</strong>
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
              aria-label="Buscar colaboradores"
            />
          </div>
        </div>

        <div className="colaboradores-tabla-contenedor">
          <table className="colaboradores-tabla">
            <thead>
              <tr>
                <th>ID</th>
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
                colaboradoresFiltrados.map((colaborador) => {
                  const activo = esActivo(
                    colaborador.estado_colaborador
                  );

                  return (
                    <tr key={colaborador.id_colaborador}>
                      <td>
                        <strong className="colaborador-numero">
                          {colaborador.id_colaborador}
                        </strong>
                      </td>

                      <td>
                        <div className="colaborador-identidad">
                          <span className="colaborador-avatar">
                            {colaborador.nombre?.charAt(0).toUpperCase() || "?"}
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
                            activo
                              ? "colaborador-estado activo"
                              : "colaborador-estado inactivo"
                          }
                        >
                          {colaborador.estado_colaborador || "Sin estado"}
                        </span>
                      </td>

                      <td>
                        <div className="colaborador-acciones-tabla">
                          <button
                            type="button"
                            className="colaborador-btn-editar"
                            onClick={() => editarColaborador(colaborador)}
                            disabled={procesando}
                          >
                            Editar
                          </button>

                          {activo && (
                            <button
                              type="button"
                              className="colaborador-btn-eliminar"
                              onClick={() =>
                                eliminarColaborador(
                                  colaborador.id_colaborador
                                )
                              }
                              disabled={procesando}
                            >
                              Desactivar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="colaboradores-vacio">
                    <span>♙</span>

                    <strong>
                      No se encontraron colaboradores
                    </strong>

                    <p>
                      {textoBusqueda
                        ? "No hay registros que coincidan con tu búsqueda."
                        : "Todavía no hay colaboradores registrados."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="colaboradores-pie-listado">
          Mostrando {colaboradoresFiltrados.length} de{" "}
          {colaboradoresLista.length} colaboradores
        </div>
      </div>

      {mostrarFormulario && (
        <div
          className="colaboradores-modal-fondo"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !operacionEnCurso.current
            ) {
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
                  {modoEdicion
                    ? "Editar colaborador"
                    : "Nuevo colaborador"}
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
                disabled={procesando}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarColaborador}>
              <div className="colaboradores-modal-contenido">
                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">
                      01
                    </span>

                    <div>
                      <h3>Identificación personal</h3>
                      <p>Datos principales del colaborador.</p>
                    </div>
                  </div>

                  <div className="colaboradores-grid">
                    <div className="colaborador-campo">
                      <label htmlFor="estado_colaborador">
                        Estado del colaborador
                      </label>

                      <select
                        id="estado_colaborador"
                        name="estado_colaborador"
                        value={formulario.estado_colaborador}
                        onChange={manejarCambio}
                        disabled={procesando}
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
                        maxLength={100}
                        required
                        disabled={procesando}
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
                        maxLength={150}
                        required
                        disabled={procesando}
                      />
                    </div>
                  </div>
                </div>

                <div className="colaboradores-separador"></div>

                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">
                      02
                    </span>

                    <div>
                      <h3>Información laboral</h3>
                      <p>Datos relacionados con su puesto de trabajo.</p>
                    </div>
                  </div>

                  <div className="colaboradores-grid">
                    <div className="colaborador-campo">
                      <label htmlFor="departamento">
                        Departamento *
                      </label>

                      <select
                        id="departamento"
                        name="id_departamento"
                        value={formulario.id_departamento}
                        onChange={manejarCambio}
                        required
                        disabled={procesando}
                      >
                        <option value="">
                          Selecciona un departamento
                        </option>

                        {departamentosLista.map((d) => (
                          <option
                            key={d.id_departamento}
                            value={d.id_departamento}
                          >
                            {d.nombre}
                          </option>
                        ))}
                      </select>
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
                        maxLength={100}
                        disabled={procesando}
                      />
                    </div>
                  </div>
                </div>

                <div className="colaboradores-separador"></div>

                <div className="colaboradores-seccion">
                  <div className="colaboradores-seccion-titulo">
                    <span className="colaboradores-seccion-icono">
                      03
                    </span>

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
                        maxLength={254}
                        disabled={procesando}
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
                        maxLength={30}
                        disabled={procesando}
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
                  disabled={procesando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="colaboradores-btn-principal"
                  disabled={procesando}
                >
                  {procesando
                    ? "Procesando..."
                    : modoEdicion
                      ? "Guardar cambios"
                      : "Guardar colaborador"}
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
