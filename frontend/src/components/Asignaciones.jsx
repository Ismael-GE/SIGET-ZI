import { useState } from "react";
import "./Asignaciones.css";

import {
  registrarAsignacion,
  finalizarAsignacion,
  obtenerAsignaciones,
  obtenerMovimientosKardex,
} from "../services/asignacionesService";
function Asignaciones({
  equipos = [],
  setEquipos,
  asignaciones = [],
  setAsignaciones,
  movimientosKardex = [],
  setMovimientosKardex,
  departamentosInventario = [],
  ubicacionesInventario = [],
  colaboradores = [],
  usuario = null,
}) {
// Obtener la fecha local sin conversiones de horario.
const obtenerFechaLocal = () => {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
};
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [mensajeGeneral, setMensajeGeneral] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mostrarFinalizacion, setMostrarFinalizacion] = useState(false);
  const [asignacionSeleccionada, setAsignacionSeleccionada] = useState(null);

  const [formularioFinalizacion, setFormularioFinalizacion] = useState({
    fechaFinalizacion: obtenerFechaLocal(),
    tipoFinalizacion: "",
    motivoFinalizacion: "",
    observacionesFinalizacion: "",
    nuevoColaborador: "",
    usuarioRecepcionFinalizacion: "",
    condicionRecepcion: "",
  });
  const formularioInicial = {
    numeroInventario: "",
    colaborador: "",
    idColaborador: "",
    departamento: "",
    idDepartamento: "",
    ubicacion: "",
    idUbicacion: "",
    usuarioEntrega: "",
    usuarioRecepcion: "",
    fechaAsignacion: "",
    condicionEntrega: "",
    observaciones: "",
  };

  const [formulario, setFormulario] = useState(formularioInicial);

  // Actualizar los campos del formulario.
  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

  // Crear eventos para el Kardex.
  const crearEventoKardex = ({
    equipo,
    tipoEvento,
    fecha,
    descripcion,
    estadoAnterior,
    estadoNuevo,
    valorAnterior = "",
    valorNuevo = "",
    observaciones = "",
    responsableAnterior = "",
    responsableNuevo = "",
    usuarioEntrega = "",
    usuarioRecepcion = "",
    idUsuario = null,
    motivo = "",
    condicionRecepcion = "",
  }) => {
    const idEvento = Date.now();

    return {
      id: idEvento,
      id_evento: idEvento,
      id_activo: equipo.id_activo ?? equipo.id,
      id_tipo_evento: null,
      id_usuario: idUsuario,
      fecha_evento: fecha,
      descripcion,
      estado_anterior: estadoAnterior,
      estado_nuevo: estadoNuevo,
      valor_anterior: valorAnterior,
      valor_nuevo: valorNuevo,
      observaciones,
      numeroInventario: equipo.numero_inventario,
      tipoMovimiento: tipoEvento,
      fechaMovimiento: fecha,
      responsableAnterior,
      responsableNuevo,
      usuarioEntrega,
      usuarioRecepcion,
      motivo,
      condicionRecepcion,
    };
  };

  // Mostrar únicamente equipos disponibles.
  const equiposDisponibles = equipos.filter(
    (equipo) =>
      equipo.estado_activo === "Disponible" &&
      Number(equipo.id_estado_activo) !== 13
  );

  // Abrir formulario.
  const abrirFormulario = () => {
    setFormulario({
      ...formularioInicial,
      fechaAsignacion: obtenerFechaLocal()
    });

    setMensaje("");
    setMostrarFormulario(true);
  };

  // Cerrar formulario.
  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    setFormulario(formularioInicial);
    setMensaje("");
  };

  // Abrir formulario de finalización.
  const abrirFinalizacion = (asignacion) => {
    setAsignacionSeleccionada(asignacion);

    setFormularioFinalizacion({
      fechaFinalizacion: new Date().toISOString().split("T")[0],
      tipoFinalizacion: "",
      motivoFinalizacion: "",
      observacionesFinalizacion: "",
      nuevoColaborador: "",
      usuarioRecepcionFinalizacion: "",
      condicionRecepcion: "",
    });

    setMensaje("");
    setMostrarFinalizacion(true);
  };

  // Actualizar campos de finalización.
  const actualizarCampoFinalizacion = (e) => {
    const { name, value } = e.target;

    setFormularioFinalizacion((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

  // Cerrar formulario de finalización.
  const cerrarFinalizacion = () => {
    setMostrarFinalizacion(false);
    setAsignacionSeleccionada(null);
    setMensaje("");
  };

  // Seleccionar colaborador y obtener su departamento automáticamente.
  const seleccionarColaborador = (e) => {
    const idSeleccionado = e.target.value;

    const seleccionado = colaboradores.find(
      (colaborador) =>
        String(colaborador.id_colaborador) === idSeleccionado
    );

    const departamento = seleccionado
      ? departamentosInventario.find(
          (elemento) =>
            String(elemento.id_departamento) ===
            String(seleccionado.id_departamento)
        )
      : null;

    setFormulario((actual) => ({
      ...actual,
      idColaborador: idSeleccionado,
      colaborador: seleccionado
        ? `${seleccionado.nombre} ${seleccionado.apellidos}`
        : "",
      idDepartamento: departamento
        ? String(departamento.id_departamento)
        : "",
      departamento: departamento ? departamento.nombre : "",
    }));
  };

  // Seleccionar ubicación conservando su identificador real.
  const seleccionarUbicacion = (e) => {
    const idSeleccionado = e.target.value;

    const ubicacionSeleccionada = ubicacionesInventario.find(
      (ubicacion) =>
        String(ubicacion.id_ubicacion) === idSeleccionado
    );

    setFormulario((actual) => ({
      ...actual,
      idUbicacion: idSeleccionado,
      ubicacion: ubicacionSeleccionada
        ? ubicacionSeleccionada.nombre
        : "",
    }));
  };

    // Registrar una nueva asignación en SQL Server.
  const guardarAsignacion = async (e) => {
    e.preventDefault();

    if (
      !formulario.numeroInventario ||
      !formulario.idColaborador ||
      !formulario.idDepartamento ||
      !formulario.idUbicacion ||
      !formulario.fechaAsignacion
    ) {
      setMensaje(
        "Completa los campos obligatorios. Verifica que el colaborador tenga un departamento registrado."
      );
      return;
    }

    if (!usuario?.id_usuario) {
      setMensaje(
        "No se pudo identificar al usuario que entrega el equipo. Cierra sesión e inicia nuevamente."
      );
      return;
    }

    const equipoSeleccionado = equipos.find(
      (equipo) =>
        equipo.numero_inventario === formulario.numeroInventario &&
        equipo.estado_activo === "Disponible" &&
        Number(equipo.id_estado_activo) !== 13
    );

    if (!equipoSeleccionado) {
      setMensaje("El equipo ya no está disponible para asignación.");
      return;
    }

    if (!equipoSeleccionado.id_activo) {
      setMensaje("No se encontró el identificador del activo en SQL Server.");
      return;
    }

    const datosAsignacion = {
      id_activo: Number(equipoSeleccionado.id_activo),
      id_colaborador: Number(formulario.idColaborador),
      id_departamento: Number(formulario.idDepartamento),
      id_ubicacion: Number(formulario.idUbicacion),
      id_usuario_entrega: Number(usuario.id_usuario),
      fecha_asignacion: formulario.fechaAsignacion,
      condicion_entrega: formulario.condicionEntrega || null,
      usuarioRecepcion: formulario.usuarioRecepcion || "",
      observaciones: formulario.observaciones || "",
    };

    try {
      setMensaje("Guardando asignación...");

      await registrarAsignacion(datosAsignacion);

// Consultar nuevamente las asignaciones y el Kardex.
const [
  asignacionesActualizadas,
  movimientosActualizados,
] = await Promise.all([
  obtenerAsignaciones(),
  obtenerMovimientosKardex(),
]);

setAsignaciones(asignacionesActualizadas);
setMovimientosKardex(movimientosActualizados);

      // Actualizar el inventario en pantalla.
      setEquipos((actuales) =>
        actuales.map((equipo) =>
          equipo.numero_inventario === formulario.numeroInventario
            ? {
                ...equipo,
                estado_activo: "Asignado",
                id_estado_activo: 8,
              }
            : equipo
        )
      );

      setMensaje("La asignación se registró correctamente.");

      cerrarFormulario();
    } catch (error) {
      console.error("Error al registrar la asignación:", error);

      setMensaje(
        error.message || "No fue posible registrar la asignación."
      );
    }
  };

  // Finalizar una asignación.
// Finalizar una asignación mediante SQL Server.
const guardarFinalizacion = async () => {
  if (!asignacionSeleccionada) {
    setMensaje("No se encontró la asignación que deseas finalizar.");
    return;
  }

  const {
    fechaFinalizacion,
    tipoFinalizacion,
    motivoFinalizacion,
    observacionesFinalizacion,
    nuevoColaborador,
    condicionRecepcion,
  } = formularioFinalizacion;

  // Validar los campos obligatorios.
  if (
    !fechaFinalizacion ||
    !tipoFinalizacion ||
    !motivoFinalizacion.trim()
  ) {
    setMensaje("Completa todos los campos obligatorios.");
    return;
  }

  // Validar el nuevo colaborador.
  if (
    tipoFinalizacion === "Reasignación directa" &&
    !nuevoColaborador
  ) {
    setMensaje("Selecciona el nuevo colaborador.");
    return;
  }

  // Validar la recepción física.
  if (
    tipoFinalizacion === "Recepción física por TI" &&
    !condicionRecepcion
  ) {
    setMensaje("Selecciona la condición del equipo al recibirlo.");
    return;
  }

  // Validar el usuario de soporte.
  if (!usuario?.id_usuario) {
    setMensaje("No se identificó al usuario de TI que realiza la operación.");
    return;
  }

  // Buscar la asignación activa.
  const asignacionActual = asignaciones.find(
    (elemento) =>
      String(elemento.id) === String(asignacionSeleccionada.id) &&
      elemento.estadoAsignacion === "Activa"
  );

  if (!asignacionActual) {
    setMensaje("Esta asignación ya fue finalizada o no existe.");
    return;
  }

  // Validar la fecha.
  const fechaAsignacion = String(
    asignacionActual.fechaAsignacion
  ).substring(0, 10);

  if (fechaFinalizacion < fechaAsignacion) {
    setMensaje(
      "La fecha de finalización no puede ser anterior a la asignación."
    );
    return;
  }

  try {
    setMensaje("Guardando cambios en SQL Server...");

    // Enviar la operación al backend.
    await finalizarAsignacion(asignacionActual.id, {
      tipoFinalizacion,
      fechaFinalizacion,
      motivoFinalizacion: motivoFinalizacion.trim(),
      observacionesFinalizacion: observacionesFinalizacion.trim(),

      id_colaborador_nuevo:
        tipoFinalizacion === "Reasignación directa"
          ? Number(nuevoColaborador)
          : null,

      id_usuario_entrega: Number(usuario.id_usuario),

      id_usuario_recepcion:
        tipoFinalizacion === "Recepción física por TI"
          ? Number(usuario.id_usuario)
          : null,

      condicionRecepcion:
        tipoFinalizacion === "Recepción física por TI"
          ? condicionRecepcion
          : null,
    });

    // Consultar nuevamente las asignaciones y el Kardex.
    const [
      asignacionesActualizadas,
      movimientosActualizados,
    ] = await Promise.all([
      obtenerAsignaciones(),
      obtenerMovimientosKardex(),
    ]);

    // Actualizar la información que aparece en pantalla.
    setAsignaciones(asignacionesActualizadas);
    setMovimientosKardex(movimientosActualizados);

    // Actualizar el estado del equipo si fue recibido por TI.
    if (tipoFinalizacion === "Recepción física por TI") {
      const nuevoEstado =
        condicionRecepcion === "Dañado"
          ? "En mantenimiento"
          : "Disponible";

      setEquipos((actuales) =>
        actuales.map((equipo) =>
          Number(equipo.id_activo) === Number(asignacionActual.idActivo)
            ? {
                ...equipo,
                estado_activo: nuevoEstado,
                id_estado_activo:
                  nuevoEstado === "Disponible" ? 7 : 9,
              }
            : equipo
        )
      );
    }

    
    cerrarFinalizacion();
    setMensajeGeneral("La operación se guardó correctamente.");

  } catch (error) {
    console.error("Error al finalizar la asignación:", error);

    setMensaje(
      error.message || "No fue posible guardar los cambios."
    );
  }
};

  // Filtrar asignaciones.
  const asignacionesFiltradas = asignaciones.filter((asignacion) => {
    const termino = busqueda.toLowerCase();

    return (
      (asignacion.numeroInventario || "").toLowerCase().includes(termino) ||
      (asignacion.colaborador || "").toLowerCase().includes(termino) ||
      (asignacion.departamento || "").toLowerCase().includes(termino)
    );
  });

  const activas = asignaciones.filter(
    (asignacion) => asignacion.estadoAsignacion === "Activa"
  ).length;

  const finalizadas = asignaciones.filter(
    (asignacion) => asignacion.estadoAsignacion === "Finalizada"
  ).length;

  return (
    <section className="asignaciones-page">
      <div className="asignaciones-encabezado">
        <div>
          <h2>Control de asignaciones</h2>
          <p>Administra las asignaciones de activos tecnológicos.</p>
        </div>
        {mensajeGeneral && (
        <p className="mensaje-asignacion">
        {mensajeGeneral}
        </p>
        )}

        <button
          className="btn-nueva-asignacion"
          onClick={abrirFormulario}
        >
          + Nueva asignación
        </button>
      </div>

      <div className="asignaciones-resumen">
        <article className="asignacion-indicador">
          <span>Total de asignaciones</span>
          <strong>{asignaciones.length}</strong>
        </article>

        <article className="asignacion-indicador">
          <span>Asignaciones activas</span>
          <strong>{activas}</strong>
        </article>

        <article className="asignacion-indicador">
          <span>Asignaciones finalizadas</span>
          <strong>{finalizadas}</strong>
        </article>

        <article className="asignacion-indicador">
          <span>Equipos disponibles</span>
          <strong>{equiposDisponibles.length}</strong>
        </article>
      </div>

      <div className="asignaciones-tabla-contenedor">
        <div className="asignaciones-busqueda">
          <input
            type="text"
            placeholder="Buscar por inventario, colaborador o departamento..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <table className="asignaciones-tabla">
          <thead>
            <tr>
              <th>Inventario</th>
              <th>Colaborador</th>
              <th>Departamento</th>
              <th>Fecha de asignación</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {asignacionesFiltradas.length > 0 ? (
              asignacionesFiltradas.map((asignacion) => (
                <tr key={asignacion.id}>
                  <td>{asignacion.numeroInventario}</td>
                  <td>{asignacion.colaborador}</td>
                  <td>{asignacion.departamento || "No especificado"}</td>
                  <td>{asignacion.fechaAsignacion}</td>

                  <td>
                    <span
                      className={
                        asignacion.estadoAsignacion === "Activa"
                          ? "estado-asignacion activa"
                          : "estado-asignacion devuelta"
                      }
                    >
                      {asignacion.estadoAsignacion}
                    </span>
                  </td>

                  <td>
                    {asignacion.estadoAsignacion === "Activa" ? (
                      <button
                        className="btn-devolucion"
                        onClick={() => abrirFinalizacion(asignacion)}
                      >
                        Finalizar asignación
                      </button>
                    ) : (
                      <span className="devolucion-completada">
                        Finalizada: {asignacion.fechaFinalizacion}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="sin-asignaciones">
                  {busqueda
                    ? "No se encontraron asignaciones."
                    : "Aún no hay asignaciones registradas."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Formulario de nueva asignación */}
      {mostrarFormulario && (
        <div className="asignaciones-modal-fondo">
          <div className="asignaciones-modal">
            <div className="asignaciones-modal-encabezado">
              <h2>Nueva asignación</h2>

              <button type="button" onClick={cerrarFormulario}>
                ×
              </button>
            </div>

            <form onSubmit={guardarAsignacion}>
              <h3>Información del activo y colaborador</h3>

              <div className="asignaciones-form-grid">
                <div>
                  <label>Número de inventario *</label>

                  <select
                    name="numeroInventario"
                    value={formulario.numeroInventario}
                    onChange={actualizarCampo}
                    required
                  >
                    <option value="">
                      Selecciona un equipo disponible
                    </option>

                    {equiposDisponibles.map((equipo) => (
                      <option
                        key={equipo.numero_inventario}
                        value={equipo.numero_inventario}
                      >
                        {equipo.numero_inventario} - {equipo.marca}{" "}
                        {equipo.modelo}
                      </option>
                    ))}
                  </select>

                  {equiposDisponibles.length === 0 && (
                    <small>
                      No hay equipos disponibles en el inventario.
                    </small>
                  )}
                </div>

                <div>
                  <label>Colaborador *</label>

                  <select
                    name="idColaborador"
                    value={formulario.idColaborador}
                    onChange={seleccionarColaborador}
                    required
                  >
                    <option value="">Selecciona un colaborador</option>

                    {colaboradores.map((colaborador) => (
                      <option
                        key={colaborador.id_colaborador}
                        value={colaborador.id_colaborador}
                      >
                        {colaborador.nombre} {colaborador.apellidos}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label>Departamento *</label>

                  <input
                    type="text"
                    value={
                      formulario.departamento ||
                      "Se asigna automáticamente según el colaborador"
                    }
                    disabled
                  />

                  {!formulario.idDepartamento &&
                    formulario.idColaborador && (
                      <small>
                        El colaborador seleccionado no tiene un departamento
                        registrado. No se puede continuar con la asignación.
                      </small>
                    )}
                </div>

                <div>
                  <label>Ubicación *</label>

                  <select
                    name="idUbicacion"
                    value={formulario.idUbicacion}
                    onChange={seleccionarUbicacion}
                    required
                  >
                    <option value="">Selecciona una ubicación</option>

                    {ubicacionesInventario.map((ubicacion) => (
                      <option
                        key={ubicacion.id_ubicacion}
                        value={ubicacion.id_ubicacion}
                      >
                        {ubicacion.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <h3>Datos de la entrega</h3>

              <div className="asignaciones-form-grid">
                <div>
                  <label>Usuario que entrega</label>

                  <input
                    type="text"
                    value={
                      usuario
                        ? `${usuario.nombre} ${usuario.apellidos} (${usuario.nombre_usuario})`
                        : "No hay usuario identificado"
                    }
                    disabled
                  />
                </div>

                <div>
                  <label>Usuario que recibe</label>

                  <input
                    name="usuarioRecepcion"
                    value={formulario.usuarioRecepcion}
                    onChange={actualizarCampo}
                    placeholder="Responsable de la recepción"
                  />
                </div>

                <div>
                  <label>Fecha de asignación *</label>

                  <input
                    type="date"
                    name="fechaAsignacion"
                    value={formulario.fechaAsignacion}
                    onChange={actualizarCampo}
                    required
                  />
                </div>

                <div>
                  <label>Condición de entrega</label>

                  <select
                    name="condicionEntrega"
                    value={formulario.condicionEntrega}
                    onChange={actualizarCampo}
                  >
                    <option value="">Selecciona una opción</option>
                    <option value="Bueno">Bueno</option>
                    <option value="Regular">Regular</option>
                    <option value="Dañado">Dañado</option>
                  </select>
                </div>
              </div>

              <div className="asignaciones-campo-completo">
                <label>Observaciones</label>

                <textarea
                  name="observaciones"
                  value={formulario.observaciones}
                  onChange={actualizarCampo}
                  placeholder="Información adicional sobre la asignación..."
                  rows="3"
                />
              </div>

              {mensaje && (
                <p className="mensaje-asignacion">{mensaje}</p>
              )}

              <div className="asignaciones-modal-acciones">
                <button type="button" onClick={cerrarFormulario}>
                  Cancelar
                </button>

                <button type="submit">
                  Registrar asignación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Formulario de finalización */}
      {mostrarFinalizacion && asignacionSeleccionada && (
        <div className="asignaciones-modal-fondo">
          <div className="asignaciones-modal">
            <div className="asignaciones-modal-encabezado">
              <h2>Finalizar asignación</h2>

              <button
                type="button"
                onClick={cerrarFinalizacion}
              >
                ×
              </button>
            </div>

            <div>
              <h3>Información de la asignación</h3>

              <p>
                <strong>Inventario:</strong>{" "}
                {asignacionSeleccionada.numeroInventario}
              </p>

              <p>
                <strong>Colaborador:</strong>{" "}
                {asignacionSeleccionada.colaborador}
              </p>

              <h3>Datos de finalización</h3>

              <div className="asignaciones-form-grid">
                <div>
                  <label>Fecha de finalización *</label>

                  <input
                    type="date"
                    name="fechaFinalizacion"
                    value={formularioFinalizacion.fechaFinalizacion}
                    onChange={actualizarCampoFinalizacion}
                    required
                  />
                </div>

                <div>
                  <label>Tipo de finalización *</label>

                  <select
                    name="tipoFinalizacion"
                    value={formularioFinalizacion.tipoFinalizacion}
                    onChange={actualizarCampoFinalizacion}
                    required
                  >
                    <option value="">Selecciona una opción</option>

                    <option value="Reasignación directa">
                      Reasignación directa a otro colaborador
                    </option>

                    <option value="Recepción física por TI">
                      Recepción física por el área de TI
                    </option>
                  </select>
                </div>
              </div>

              {formularioFinalizacion.tipoFinalizacion ===
  "Reasignación directa" && (
  <div className="asignaciones-campo-completo">
    <label>Seleccionar nuevo colaborador *</label>

    <select
      name="nuevoColaborador"
      value={formularioFinalizacion.nuevoColaborador}
      onChange={actualizarCampoFinalizacion}
      required
    >
      <option value="">Selecciona un colaborador</option>

      {colaboradores.map((colaborador) => (
        <option
          key={colaborador.id_colaborador}
          value={colaborador.id_colaborador}
        >
          {colaborador.nombre} {colaborador.apellidos}
        </option>
      ))}
    </select>
  </div>
)}

              {formularioFinalizacion.tipoFinalizacion ===
                "Recepción física por TI" && (
                <div className="asignaciones-form-grid">
                 <div><label>Usuario de TI que recibe</label>

                <input type="text" value={usuario? `${usuario.nombre} ${usuario.apellidos} (${usuario.nombre_usuario})`: "No hay usuario identificado"
                }
                disabled
                />
                </div>

                  <div>
                    <label>Condición del equipo al recibirlo *</label>

                    <select
                      name="condicionRecepcion"
                      value={formularioFinalizacion.condicionRecepcion}
                      onChange={actualizarCampoFinalizacion}
                      required
                    >
                      <option value="">Selecciona una opción</option>
                      <option value="Bueno">Bueno</option>
                      <option value="Regular">Regular</option>
                      <option value="Dañado">Dañado</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="asignaciones-campo-completo">
                <label>Motivo de finalización *</label>

                <textarea
                  name="motivoFinalizacion"
                  value={formularioFinalizacion.motivoFinalizacion}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Describe el motivo por el que finaliza la asignación..."
                  rows="3"
                  required
                />
              </div>

              <div className="asignaciones-campo-completo">
                <label>Observaciones</label>

                <textarea
                  name="observacionesFinalizacion"
                  value={formularioFinalizacion.observacionesFinalizacion}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Información adicional..."
                  rows="3"
                />
              </div>

              {mensaje && (
                <p className="mensaje-asignacion">{mensaje}</p>
              )}

              <div className="asignaciones-modal-acciones">
                <button
                  type="button"
                  onClick={cerrarFinalizacion}
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={guardarFinalizacion}
                >
                  Confirmar finalización
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default Asignaciones;
