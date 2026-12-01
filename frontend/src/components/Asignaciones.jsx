
import { useState } from "react";
import "./Asignaciones.css";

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
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const [mostrarFinalizacion, setMostrarFinalizacion] = useState(false);
  const [asignacionSeleccionada, setAsignacionSeleccionada] = useState(null);

  const [formularioFinalizacion, setFormularioFinalizacion] = useState({
    fechaFinalizacion: new Date().toISOString().split("T")[0],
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
      fechaAsignacion: new Date().toISOString().split("T")[0],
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

  // Registrar una nueva asignación.
  const guardarAsignacion = (e) => {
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

    const nombreUsuarioEntrega =
      `${usuario.nombre} ${usuario.apellidos}`.trim();

    const nuevaAsignacion = {
      id: Date.now(),

      ...formulario,

      idActivo: equipoSeleccionado.id_activo,
      idColaborador: Number(formulario.idColaborador),
      idDepartamento: Number(formulario.idDepartamento),
      idUbicacion: Number(formulario.idUbicacion),

      idUsuarioEntrega: Number(usuario.id_usuario),
      nombreUsuarioEntrega,
      usuarioEntrega: nombreUsuarioEntrega,

      colaborador: formulario.colaborador.trim(),
      estadoAsignacion: "Activa",
      marca: equipoSeleccionado.marca,
      modelo: equipoSeleccionado.modelo,
      fechaFinalizacion: "",
      tipoFinalizacion: "",
    };

    setAsignaciones((actuales) => [
      ...actuales,
      nuevaAsignacion,
    ]);

    const nuevoMovimiento = crearEventoKardex({
      equipo: equipoSeleccionado,
      tipoEvento: "Asignación",
      fecha: formulario.fechaAsignacion,
      descripcion: `Asignación del activo ${equipoSeleccionado.numero_inventario} al colaborador ${formulario.colaborador.trim()}.`,
      estadoAnterior: "Disponible",
      estadoNuevo: "Asignado",
      valorAnterior: "Sin asignar",
      valorNuevo: formulario.colaborador.trim(),
      responsableAnterior: "",
      responsableNuevo: formulario.colaborador.trim(),
      usuarioEntrega: nombreUsuarioEntrega,
      usuarioRecepcion: formulario.usuarioRecepcion,
      idUsuario: usuario.id_usuario,
      motivo: "Asignación inicial",
      observaciones: formulario.observaciones,
    });

    setMovimientosKardex((actuales) => [
      ...actuales,
      nuevoMovimiento,
    ]);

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

    cerrarFormulario();
  };

  // Finalizar una asignación.
  const guardarFinalizacion = () => {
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
      usuarioRecepcionFinalizacion,
      condicionRecepcion,
    } = formularioFinalizacion;

    if (
      !fechaFinalizacion ||
      !tipoFinalizacion ||
      !motivoFinalizacion.trim()
    ) {
      setMensaje("Completa todos los campos obligatorios.");
      return;
    }

    if (
      tipoFinalizacion === "Reasignación directa" &&
      !nuevoColaborador.trim()
    ) {
      setMensaje("Escribe el nombre del nuevo colaborador.");
      return;
    }

    if (
      tipoFinalizacion === "Recepción física por TI" &&
      (!usuarioRecepcionFinalizacion.trim() || !condicionRecepcion)
    ) {
      setMensaje("Completa los datos de recepción física por TI.");
      return;
    }

    if (fechaFinalizacion < asignacionSeleccionada.fechaAsignacion) {
      setMensaje(
        "La fecha de finalización no puede ser anterior a la asignación."
      );
      return;
    }

    const asignacionActual = asignaciones.find(
      (elemento) =>
        elemento.id === asignacionSeleccionada.id &&
        elemento.estadoAsignacion === "Activa"
    );

    if (!asignacionActual) {
      setMensaje("Esta asignación ya fue finalizada o no existe.");
      return;
    }

    const equipo = equipos.find(
      (elemento) =>
        elemento.numero_inventario ===
        asignacionSeleccionada.numeroInventario
    );

    if (!equipo) {
      setMensaje("No se encontró el equipo en el inventario.");
      return;
    }

    const momento = Date.now();

    const asignacionFinalizada = {
      ...asignacionActual,
      estadoAsignacion: "Finalizada",
      fechaFinalizacion,
      tipoFinalizacion,
      motivoFinalizacion: motivoFinalizacion.trim(),
      observacionesFinalizacion: observacionesFinalizacion.trim(),
    };

    // Reasignación directa a otro colaborador.
    if (tipoFinalizacion === "Reasignación directa") {
      const nuevaAsignacion = {
        id: momento + 1,
        numeroInventario: asignacionActual.numeroInventario,
        idActivo: asignacionActual.idActivo,
        colaborador: nuevoColaborador.trim(),
        departamento: asignacionActual.departamento,
        idDepartamento: asignacionActual.idDepartamento,
        ubicacion: asignacionActual.ubicacion,
        idUbicacion: asignacionActual.idUbicacion,
        usuarioEntrega: "",
        usuarioRecepcion: "",
        idUsuarioEntrega: usuario?.id_usuario ?? null,
        nombreUsuarioEntrega: usuario
          ? `${usuario.nombre} ${usuario.apellidos}`.trim()
          : "",
        fechaAsignacion: fechaFinalizacion,
        condicionEntrega: "",
        observaciones: observacionesFinalizacion.trim(),
        estadoAsignacion: "Activa",
        marca: equipo.marca,
        modelo: equipo.modelo,
        fechaFinalizacion: "",
        tipoFinalizacion: "",
      };

      setAsignaciones((actuales) => [
        ...actuales.map((elemento) =>
          elemento.id === asignacionActual.id
            ? asignacionFinalizada
            : elemento
        ),
        nuevaAsignacion,
      ]);

      const nuevoMovimiento = crearEventoKardex({
        equipo,
        tipoEvento: "Reasignación",
        fecha: fechaFinalizacion,
        descripcion: `Reasignación del activo ${equipo.numero_inventario} de ${asignacionActual.colaborador} a ${nuevoColaborador.trim()}.`,
        estadoAnterior: "Asignado",
        estadoNuevo: "Asignado",
        valorAnterior: asignacionActual.colaborador,
        valorNuevo: nuevoColaborador.trim(),
        responsableAnterior: asignacionActual.colaborador,
        responsableNuevo: nuevoColaborador.trim(),
        idUsuario: usuario?.id_usuario ?? null,
        motivo: motivoFinalizacion.trim(),
        observaciones: observacionesFinalizacion.trim(),
      });

      setMovimientosKardex((actuales) => [
        ...actuales,
        nuevoMovimiento,
      ]);
    }

    // Recepción física por TI.
    if (tipoFinalizacion === "Recepción física por TI") {
      const nuevoEstado =
        condicionRecepcion === "Dañado"
          ? "En mantenimiento"
          : "Disponible";

      setAsignaciones((actuales) =>
        actuales.map((elemento) =>
          elemento.id === asignacionActual.id
            ? asignacionFinalizada
            : elemento
        )
      );

      setEquipos((actuales) =>
        actuales.map((elemento) =>
          elemento.numero_inventario ===
          asignacionActual.numeroInventario
            ? {
                ...elemento,
                estado_activo: nuevoEstado,
                id_estado_activo:
                  nuevoEstado === "Disponible" ? 7 : 9,
              }
            : elemento
        )
      );

      const nuevoMovimiento = crearEventoKardex({
        equipo,
        tipoEvento: "Recepción física por TI",
        fecha: fechaFinalizacion,
        descripcion: `Recepción física del activo ${equipo.numero_inventario} por el área de TI. Condición: ${condicionRecepcion}.`,
        estadoAnterior: "Asignado",
        estadoNuevo: nuevoEstado,
        valorAnterior: asignacionActual.colaborador,
        valorNuevo: "Área de TI",
        responsableAnterior: asignacionActual.colaborador,
        responsableNuevo: "Área de TI",
        usuarioRecepcion: usuarioRecepcionFinalizacion.trim(),
        idUsuario: usuario?.id_usuario ?? null,
        motivo: motivoFinalizacion.trim(),
        condicionRecepcion,
        observaciones: observacionesFinalizacion.trim(),
      });

      setMovimientosKardex((actuales) => [
        ...actuales,
        nuevoMovimiento,
      ]);
    }

    cerrarFinalizacion();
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
                  <label>Nombre del nuevo colaborador *</label>

                  <input
                    type="text"
                    name="nuevoColaborador"
                    value={formularioFinalizacion.nuevoColaborador}
                    onChange={actualizarCampoFinalizacion}
                    placeholder="Nombre del nuevo colaborador"
                    required
                  />
                </div>
              )}

              {formularioFinalizacion.tipoFinalizacion ===
                "Recepción física por TI" && (
                <div className="asignaciones-form-grid">
                  <div>
                    <label>Usuario de TI que recibe *</label>

                    <input
                      type="text"
                      name="usuarioRecepcionFinalizacion"
                      value={
                        formularioFinalizacion.usuarioRecepcionFinalizacion
                      }
                      onChange={actualizarCampoFinalizacion}
                      placeholder="Nombre de quien recibe"
                      required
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
