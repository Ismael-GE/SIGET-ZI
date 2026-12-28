
import { useMemo, useState } from "react";
import {
  obtenerAsignaciones,
  registrarAsignacion,
  finalizarAsignacion,
  obtenerMovimientosKardex,
} from "../services/asignacionesService";
import { obtenerActivos } from "../services/activosService";
import "./Asignaciones.css";

const fechaActual = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
};

const obtenerIdActivo = (activo) =>
  activo?.id_activo ?? activo?.idActivo ?? activo?.id;

const obtenerIdColaborador = (colaborador) =>
  colaborador?.id_colaborador ??
  colaborador?.idColaborador ??
  colaborador?.id;

const obtenerNombreColaborador = (colaborador) =>
  `${colaborador?.nombre ?? colaborador?.nombre_colaborador ?? ""} ${
    colaborador?.apellidos ?? colaborador?.apellidos_colaborador ?? ""
  }`.trim() || colaborador?.nombre_completo || "Colaborador sin nombre";

const obtenerIdDepartamento = (colaborador) =>
  colaborador?.id_departamento ?? colaborador?.idDepartamento;

const obtenerNombreDepartamento = (departamento) =>
  departamento?.nombre ?? departamento?.departamento ?? "";

const obtenerIdUbicacion = (ubicacion) =>
  ubicacion?.id_ubicacion ?? ubicacion?.idUbicacion ?? ubicacion?.id;

const obtenerNombreUbicacion = (ubicacion) =>
  ubicacion?.nombre ?? ubicacion?.ubicacion ?? "";

const obtenerFechaISO = (fecha) => {
  if (!fecha) return "";
  const valor = String(fecha).slice(0, 10);
  return /^\\d{4}-\\d{2}-\\d{2}$/.test(valor) ? valor : "";
};

const estaHabilitado = (registro) => {
  const valor =
    registro?.habilitado ??
    registro?.activo ??
    registro?.estado ??
    registro?.estado_ubicacion ??
    registro?.estado_colaborador;

  if (valor === undefined || valor === null || valor === "") return true;
  if (valor === false || valor === 0) return false;

  const normalizado = String(valor).trim().toLowerCase();
  return !["0", "false", "inactivo", "inactiva", "deshabilitado", "deshabilitada"].includes(
    normalizado
  );
};

const obtenerFechaTexto = (fecha) => {
  if (!fecha) return "—";

  const valor = String(fecha).slice(0, 10);
  const partes = valor.split("-");

  if (partes.length === 3 && partes[0].length === 4) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  const fechaConvertida = new Date(fecha);

  return Number.isNaN(fechaConvertida.getTime())
    ? "—"
    : fechaConvertida.toLocaleDateString("es-MX");
};

function Asignaciones({
  equipos = [],
  setEquipos = () => {},
  asignaciones = [],
  setAsignaciones = () => {},
  movimientosKardex = [],
  setMovimientosKardex = () => {},
  departamentosInventario = [],
  ubicacionesInventario = [],
  colaboradores = [],
}) {
  const [modalAsignacion, setModalAsignacion] = useState(false);
  const [modalFinalizacion, setModalFinalizacion] = useState(false);
  const [tipoFinalizacion, setTipoFinalizacion] = useState("");
  const [asignacionSeleccionada, setAsignacionSeleccionada] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todas");
  const [pestana, setPestana] = useState("asignaciones");

  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("");

  const [formulario, setFormulario] = useState({
    id_activo: "",
    id_colaborador: "",
    id_ubicacion: "",
    fecha_asignacion: fechaActual(),
    condicion_entrega: "Bueno",
    observaciones: "",
  });

  const [formularioFinalizacion, setFormularioFinalizacion] = useState({
    fechaFinalizacion: fechaActual(),
    motivoFinalizacion: "",
    observacionesFinalizacion: "",
    id_colaborador_nuevo: "",
    condicionRecepcion: "Bueno",
  });

  const mostrarMensaje = (texto, tipo = "exito") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
  };

  const limpiarFormulario = () => {
    setFormulario({
      id_activo: "",
      id_colaborador: "",
      id_ubicacion: "",
      fecha_asignacion: fechaActual(),
      condicion_entrega: "Bueno",
      observaciones: "",
    });
  };

  const limpiarFormularioFinalizacion = () => {
    setFormularioFinalizacion({
      fechaFinalizacion: fechaActual(),
      motivoFinalizacion: "",
      observacionesFinalizacion: "",
      id_colaborador_nuevo: "",
      condicionRecepcion: "Bueno",
    });
  };

  const recargarDatos = async () => {
    const resultados = await Promise.allSettled([
      obtenerActivos(),
      obtenerAsignaciones(),
      obtenerMovimientosKardex(),
    ]);

    if (resultados[0].status === "fulfilled") {
      setEquipos(resultados[0].value || []);
    }

    if (resultados[1].status === "fulfilled") {
      setAsignaciones(resultados[1].value || []);
    }

    if (resultados[2].status === "fulfilled") {
      setMovimientosKardex(resultados[2].value || []);
    }

    const errores = resultados.filter(
      (resultado) => resultado.status === "rejected"
    );

    if (errores.length) {
      console.error("Errores al actualizar datos de asignaciones:", errores);
      throw new Error(
        "La operación se procesó, pero no fue posible actualizar todos los datos de la pantalla. Recarga el módulo."
      );
    }
  };

  const recargarYNotificar = async (mensajeExito) => {
    try {
      await recargarDatos();
      mostrarMensaje(mensajeExito);
    } catch (error) {
      console.error("La operación se guardó, pero falló la actualización de pantalla:", error);
      mostrarMensaje(
        `${mensajeExito} Sin embargo, no se pudieron actualizar todos los datos de la pantalla. Recarga el módulo.`,
        "exito"
      );
    }
  };

  const colaboradoresActivos = useMemo(
    () =>
      colaboradores.filter((colaborador) => {
        const estado = String(
          colaborador.estado_colaborador ??
            colaborador.estado ??
            ""
        )
          .trim()
          .toLowerCase();

        return estado === "activo" && estaHabilitado(colaborador);
      }),
    [colaboradores]
  );

  const ubicacionesHabilitadas = useMemo(
    () => ubicacionesInventario.filter(estaHabilitado),
    [ubicacionesInventario]
  );

  const activosDisponibles = useMemo(
    () =>
      equipos.filter((activo) => {
        const estado = String(
          activo.estado_activo ?? activo.estado ?? ""
        )
          .trim()
          .toLowerCase();

        return estado === "disponible" && activo.permite_asignacion !== false;
      }),
    [equipos]
  );

  const colaboradorSeleccionado = useMemo(
    () =>
      colaboradoresActivos.find(
        (colaborador) =>
          String(obtenerIdColaborador(colaborador)) ===
          String(formulario.id_colaborador)
      ),
    [colaboradoresActivos, formulario.id_colaborador]
  );

  const departamentoSeleccionado = useMemo(() => {
    if (!colaboradorSeleccionado) return "";

    const idDepartamento = obtenerIdDepartamento(colaboradorSeleccionado);

    const departamento = departamentosInventario.find(
      (item) =>
        String(item.id_departamento ?? item.id) ===
        String(idDepartamento)
    );

    return (
      obtenerNombreDepartamento(departamento) ||
      colaboradorSeleccionado.departamento ||
      colaboradorSeleccionado.nombre_departamento ||
      ""
    );
  }, [
    colaboradorSeleccionado,
    departamentosInventario,
  ]);

  const asignacionesFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return asignaciones.filter((asignacion) => {
      const texto = [
        asignacion.numeroInventario,
        asignacion.numero_inventario,
        asignacion.marca,
        asignacion.modelo,
        asignacion.colaborador,
        asignacion.departamento,
        asignacion.ubicacion,
        asignacion.estadoAsignacion,
        asignacion.estado_asignacion,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const coincideBusqueda = !termino || texto.includes(termino);

      const estado =
        asignacion.estadoAsignacion ??
        asignacion.estado_asignacion ??
        "";

      const coincideEstado =
        filtroEstado === "Todas" || estado === filtroEstado;

      return coincideBusqueda && coincideEstado;
    });
  }, [asignaciones, busqueda, filtroEstado]);

  const asignacionesActivas = asignaciones.filter(
    (asignacion) =>
      (asignacion.estadoAsignacion ?? asignacion.estado_asignacion) ===
      "Activa"
  );

  const asignacionesFinalizadas = asignaciones.filter(
    (asignacion) =>
      (asignacion.estadoAsignacion ?? asignacion.estado_asignacion) ===
      "Finalizada"
  );

  const totalActivosAsignados = asignacionesActivas.length;
  const totalHistorial = asignacionesFinalizadas.length;

  const movimientosAsignaciones = useMemo(
    () =>
      movimientosKardex.filter((movimiento) => {
        const descripcion = [
          movimiento.descripcion,
          movimiento.tipoEvento,
        ]
          .filter(Boolean)
          .join(" ")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase();

        return (
          descripcion.includes("asignacion") ||
          descripcion.includes("reasignacion") ||
          descripcion.includes("recepcion") ||
          descripcion.includes("devolucion")
        );
      }),
    [movimientosKardex]
  );

  const actualizarCampo = (campo, valor) => {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  };

  const actualizarCampoFinalizacion = (campo, valor) => {
    setFormularioFinalizacion((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));
  };

  const guardarAsignacion = async (evento) => {
    evento.preventDefault();

    if (
      !formulario.id_activo ||
      !formulario.id_colaborador ||
      !formulario.id_ubicacion ||
      !formulario.fecha_asignacion
    ) {
      mostrarMensaje(
        "Completa el activo, colaborador, ubicación y fecha de asignación.",
        "error"
      );
      return;
    }

    if (!colaboradorSeleccionado) {
      mostrarMensaje("Selecciona un colaborador activo.", "error");
      return;
    }

    if (!obtenerIdDepartamento(colaboradorSeleccionado)) {
      mostrarMensaje(
        "El colaborador seleccionado no tiene un departamento registrado.",
        "error"
      );
      return;
    }

    const activoSeleccionado = activosDisponibles.find(
      (activo) =>
        String(obtenerIdActivo(activo)) === String(formulario.id_activo)
    );

    if (!activoSeleccionado) {
      mostrarMensaje(
        "El activo seleccionado ya no está disponible para asignación. Actualiza el módulo.",
        "error"
      );
      return;
    }

    if (!ubicacionesHabilitadas.some(
      (ubicacion) =>
        String(obtenerIdUbicacion(ubicacion)) === String(formulario.id_ubicacion)
    )) {
      mostrarMensaje("Selecciona una ubicación habilitada.", "error");
      return;
    }

    if (formulario.fecha_asignacion > fechaActual()) {
      mostrarMensaje("La fecha de asignación no puede ser futura.", "error");
      return;
    }

    setCargando(true);
    setMensaje("");

    try {
      await registrarAsignacion({
        id_activo: Number(formulario.id_activo),
        id_colaborador: Number(formulario.id_colaborador),
        id_departamento: Number(
          obtenerIdDepartamento(colaboradorSeleccionado)
        ),
        id_ubicacion: Number(formulario.id_ubicacion),
        fecha_asignacion: formulario.fecha_asignacion,
        condicion_entrega: formulario.condicion_entrega,
        observaciones: formulario.observaciones.trim(),
      });

      setModalAsignacion(false);
      limpiarFormulario();

      await recargarYNotificar("La asignación se registró correctamente.");
    } catch (error) {
      console.error("Error al registrar asignación:", error);
      mostrarMensaje(error.message || "No fue posible registrar la asignación.", "error");
    } finally {
      setCargando(false);
    }
  };

  const abrirFinalizacion = (asignacion, tipo) => {
    setAsignacionSeleccionada(asignacion);
    setTipoFinalizacion(tipo);
    limpiarFormularioFinalizacion();
    setMensaje("");
    setModalFinalizacion(true);
  };

  const guardarFinalizacion = async (evento) => {
    evento.preventDefault();

    if (!asignacionSeleccionada) return;

    const {
      fechaFinalizacion,
      motivoFinalizacion,
      observacionesFinalizacion,
      id_colaborador_nuevo,
      condicionRecepcion,
    } = formularioFinalizacion;

    if (!fechaFinalizacion || !motivoFinalizacion.trim()) {
      mostrarMensaje(
        "Completa la fecha y el motivo de la operación.",
        "error"
      );
      return;
    }

    const fechaAsignacion = obtenerFechaISO(
      asignacionSeleccionada.fechaAsignacion ??
        asignacionSeleccionada.fecha_asignacion
    );

    if (fechaAsignacion && fechaFinalizacion < fechaAsignacion) {
      mostrarMensaje(
        "La fecha de operación no puede ser anterior a la fecha de asignación.",
        "error"
      );
      return;
    }

    if (fechaFinalizacion > fechaActual()) {
      mostrarMensaje("La fecha de operación no puede ser futura.", "error");
      return;
    }

    if (
      tipoFinalizacion === "Reasignación directa" &&
      !id_colaborador_nuevo
    ) {
      mostrarMensaje("Selecciona el nuevo colaborador.", "error");
      return;
    }

    if (
      tipoFinalizacion === "Recepción física por TI" &&
      !condicionRecepcion
    ) {
      mostrarMensaje("Selecciona la condición de recepción.", "error");
      return;
    }

    if (tipoFinalizacion === "Reasignación directa") {
      const colaboradorNuevo = colaboradoresActivos.find(
        (colaborador) =>
          String(obtenerIdColaborador(colaborador)) ===
          String(id_colaborador_nuevo)
      );

      const idColaboradorActual =
        asignacionSeleccionada.idColaborador ??
        asignacionSeleccionada.id_colaborador;

      if (!colaboradorNuevo) {
        mostrarMensaje("El nuevo colaborador no está activo o ya no está disponible.", "error");
        return;
      }

      if (
        String(obtenerIdColaborador(colaboradorNuevo)) ===
        String(idColaboradorActual)
      ) {
        mostrarMensaje("Selecciona un colaborador distinto al responsable actual.", "error");
        return;
      }

      if (!obtenerIdDepartamento(colaboradorNuevo)) {
        mostrarMensaje("El nuevo colaborador no tiene un departamento registrado.", "error");
        return;
      }
    }

    setCargando(true);
    setMensaje("");

    try {
      await finalizarAsignacion(
        asignacionSeleccionada.id ??
          asignacionSeleccionada.id_asignacion,
        {
          tipoFinalizacion,
          fechaFinalizacion,
          motivoFinalizacion: motivoFinalizacion.trim(),
          observacionesFinalizacion:
            observacionesFinalizacion.trim(),
          ...(tipoFinalizacion === "Reasignación directa"
            ? {
                id_colaborador_nuevo: Number(id_colaborador_nuevo),
              }
            : {
                condicionRecepcion,
              }),
        }
      );

      setModalFinalizacion(false);
      setAsignacionSeleccionada(null);
      limpiarFormularioFinalizacion();

      await recargarYNotificar(
        tipoFinalizacion === "Reasignación directa"
          ? "El activo se reasignó correctamente."
          : "La recepción física del activo se registró correctamente."
      );
    } catch (error) {
      console.error("Error al finalizar asignación:", error);
      mostrarMensaje(
        error.message || "No fue posible completar la operación.",
        "error"
      );
    } finally {
      setCargando(false);
    }
  };

  const cerrarModalAsignacion = () => {
    if (cargando) return;
    setModalAsignacion(false);
    limpiarFormulario();
  };

  const cerrarModalFinalizacion = () => {
    if (cargando) return;
    setModalFinalizacion(false);
    setAsignacionSeleccionada(null);
    limpiarFormularioFinalizacion();
  };

  return (
    <section className="asignaciones-page">
      <header className="asignaciones-encabezado">
        <div>
          <h2>Asignaciones de activos</h2>
          <p>
            Administra las entregas, reasignaciones y recepciones de
            equipos asignados a los colaboradores.
          </p>
        </div>

        <button
          type="button"
          className="btn-nueva-asignacion"
          onClick={() => {
            setMensaje("");
            limpiarFormulario();
            setModalAsignacion(true);
          }}
        >
          + Nueva asignación
        </button>
      </header>

      {mensaje && (
        <div
          className={`mensaje-asignacion ${
            tipoMensaje === "error" ? "mensaje-error" : "mensaje-exito"
          }`}
          role="alert"
        >
          {mensaje}
        </div>
      )}

      <div className="asignaciones-resumen">
        <article className="asignacion-indicador">
          <span className="indicador-etiqueta">Activos asignados</span>
          <strong>{totalActivosAsignados}</strong>
          <small>Asignaciones actualmente activas</small>
        </article>

        <article className="asignacion-indicador">
          <span className="indicador-etiqueta">Historial</span>
          <strong>{totalHistorial}</strong>
          <small>Asignaciones finalizadas</small>
        </article>

        <article className="asignacion-indicador">
          <span className="indicador-etiqueta">Activos disponibles</span>
          <strong>{activosDisponibles.length}</strong>
          <small>Disponibles para una nueva asignación</small>
        </article>
      </div>

      <nav className="asignaciones-pestanas">
        <button
          type="button"
          className={pestana === "asignaciones" ? "activa" : ""}
          onClick={() => setPestana("asignaciones")}
        >
          Asignaciones
        </button>

        <button
          type="button"
          className={pestana === "historial" ? "activa" : ""}
          onClick={() => setPestana("historial")}
        >
          Historial
        </button>

        <button
          type="button"
          className={pestana === "kardex" ? "activa" : ""}
          onClick={() => setPestana("kardex")}
        >
          Movimientos Kardex
        </button>
      </nav>

      {pestana !== "kardex" && (
        <>
          <div className="asignaciones-filtros">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => setBusqueda(evento.target.value)}
              placeholder="Buscar por inventario, equipo, colaborador..."
              aria-label="Buscar asignaciones"
            />

            <select
              value={filtroEstado}
              onChange={(evento) => setFiltroEstado(evento.target.value)}
              aria-label="Filtrar por estado"
            >
              <option value="Todas">Todos los estados</option>
              <option value="Activa">Activas</option>
              <option value="Finalizada">Finalizadas</option>
            </select>
          </div>

          <div className="asignaciones-tabla-contenedor">
            <table className="asignaciones-tabla">
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Colaborador</th>
                  <th>Departamento</th>
                  <th>Ubicación</th>
                  <th>Fecha de asignación</th>
                  <th>Estado</th>
                  {pestana === "asignaciones" && <th>Acciones</th>}
                </tr>
              </thead>

              <tbody>
                {asignacionesFiltradas
                  .filter((asignacion) => {
                    const estado =
                      asignacion.estadoAsignacion ??
                      asignacion.estado_asignacion;

                    return pestana === "historial"
                      ? estado === "Finalizada"
                      : estado === "Activa";
                  })
                  .map((asignacion) => {
                    const estado =
                      asignacion.estadoAsignacion ??
                      asignacion.estado_asignacion;

                    return (
                      <tr key={asignacion.id ?? asignacion.id_asignacion}>
                        <td>
                          <strong>
                            {asignacion.numeroInventario ??
                              asignacion.numero_inventario ??
                              "Sin inventario"}
                          </strong>
                          <small>
                            {[asignacion.marca, asignacion.modelo]
                              .filter(Boolean)
                              .join(" ")}
                          </small>
                        </td>

                        <td>
                          {asignacion.colaborador ||
                            `${asignacion.nombre_colaborador ?? ""} ${
                              asignacion.apellidos_colaborador ?? ""
                            }`.trim() ||
                            "Sin colaborador"}
                        </td>

                        <td>
                          {asignacion.departamento || "—"}
                        </td>

                        <td>{asignacion.ubicacion || "—"}</td>

                        <td>
                          {obtenerFechaTexto(
                            asignacion.fechaAsignacion ??
                              asignacion.fecha_asignacion
                          )}
                        </td>

                        <td>
                          <span
                            className={`estado-asignacion ${
                              estado === "Activa"
                                ? "estado-activa"
                                : "estado-finalizada"
                            }`}
                          >
                            {estado}
                          </span>
                        </td>

                        {pestana === "asignaciones" && (
                          <td>
                            {estado === "Activa" ? (
                              <div className="asignaciones-acciones">
                                <button
                                  type="button"
                                  className="btn-reasignar"
                                  onClick={() =>
                                    abrirFinalizacion(
                                      asignacion,
                                      "Reasignación directa"
                                    )
                                  }
                                >
                                  Reasignar
                                </button>

                                <button
                                  type="button"
                                  className="btn-devolucion"
                                  onClick={() =>
                                    abrirFinalizacion(
                                      asignacion,
                                      "Recepción física por TI"
                                    )
                                  }
                                >
                                  Recibir
                                </button>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}

                {asignacionesFiltradas.filter((asignacion) => {
                  const estado =
                    asignacion.estadoAsignacion ??
                    asignacion.estado_asignacion;

                  return pestana === "historial"
                    ? estado === "Finalizada"
                    : estado === "Activa";
                }).length === 0 && (
                  <tr>
                    <td
                      colSpan={pestana === "asignaciones" ? 7 : 6}
                      className="sin-asignaciones"
                    >
                      No se encontraron asignaciones para mostrar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pestana === "kardex" && (
        <div className="asignaciones-tabla-contenedor">
          <table className="asignaciones-tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Activo</th>
                <th>Movimiento</th>
                <th>Usuario</th>
                <th>Estado anterior</th>
                <th>Estado nuevo</th>
                <th>Observaciones</th>
              </tr>
            </thead>

            <tbody>
              {movimientosAsignaciones.map((movimiento) => (
                <tr key={movimiento.id ?? movimiento.id_evento}>
                  <td>{obtenerFechaTexto(movimiento.fecha)}</td>
                  <td>
                    {movimiento.numeroInventario ??
                      movimiento.numero_inventario ??
                      "—"}
                  </td>
                  <td>
                    {movimiento.tipoEvento ||
                      movimiento.descripcion ||
                      "Movimiento"}
                  </td>
                  <td>{movimiento.usuario || "—"}</td>
                  <td>{movimiento.estadoAnterior || "—"}</td>
                  <td>{movimiento.estadoNuevo || "—"}</td>
                  <td>{movimiento.observaciones || "—"}</td>
                </tr>
              ))}

              {movimientosAsignaciones.length === 0 && (
                <tr>
                  <td colSpan="7" className="sin-asignaciones">
                    No hay movimientos de asignaciones registrados en el
                    Kardex.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalAsignacion && (
        <div className="asignaciones-modal-fondo">
          <div
            className="asignaciones-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-asignacion"
          >
            <div className="asignaciones-modal-encabezado">
              <div>
                <h3 id="titulo-modal-asignacion">
                  Registrar asignación
                </h3>
                <p>
                  Registra la entrega de un activo a un colaborador.
                </p>
              </div>

              <button
                type="button"
                className="asignaciones-modal-cerrar"
                onClick={cerrarModalAsignacion}
                disabled={cargando}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarAsignacion}>
              <div className="asignaciones-form-grid">
                <label>
                  Activo disponible *
                  <select
                    value={formulario.id_activo}
                    onChange={(evento) =>
                      actualizarCampo("id_activo", evento.target.value)
                    }
                    required
                  >
                    <option value="">Selecciona un activo</option>
                    {activosDisponibles.map((activo) => (
                      <option
                        key={obtenerIdActivo(activo)}
                        value={obtenerIdActivo(activo)}
                      >
                        {activo.numero_inventario} — {activo.marca || ""}
                        {" "}{activo.modelo || ""} ({activo.estado_activo})
                      </option>
                    ))}
                  </select>
                  {activosDisponibles.length === 0 && (
                    <small className="campo-ayuda">
                      No hay activos con estado Disponible para asignar.
                    </small>
                  )}
                </label>

                <label>
                  Colaborador *
                  <select
                    value={formulario.id_colaborador}
                    onChange={(evento) =>
                      actualizarCampo("id_colaborador", evento.target.value)
                    }
                    required
                  >
                    <option value="">Selecciona un colaborador</option>
                    {colaboradoresActivos.map((colaborador) => (
                      <option
                        key={obtenerIdColaborador(colaborador)}
                        value={obtenerIdColaborador(colaborador)}
                      >
                        {obtenerNombreColaborador(colaborador)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Departamento
                  <input
                    type="text"
                    value={departamentoSeleccionado}
                    placeholder="Se obtiene del colaborador"
                    readOnly
                  />
                </label>

                <label>
                  Ubicación *
                  <select
                    value={formulario.id_ubicacion}
                    onChange={(evento) =>
                      actualizarCampo("id_ubicacion", evento.target.value)
                    }
                    required
                  >
                    <option value="">Selecciona una ubicación</option>
                    {ubicacionesHabilitadas.map((ubicacion) => (
                      <option
                        key={obtenerIdUbicacion(ubicacion)}
                        value={obtenerIdUbicacion(ubicacion)}
                      >
                        {obtenerNombreUbicacion(ubicacion)}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Fecha de asignación *
                  <input
                    type="date"
                    max={fechaActual()}
                    value={formulario.fecha_asignacion}
                    onChange={(evento) =>
                      actualizarCampo(
                        "fecha_asignacion",
                        evento.target.value
                      )
                    }
                    required
                  />
                </label>

                <label>
                  Condición de entrega
                  <select
                    value={formulario.condicion_entrega}
                    onChange={(evento) =>
                      actualizarCampo(
                        "condicion_entrega",
                        evento.target.value
                      )
                    }
                  >
                    <option value="Bueno">Bueno</option>
                    <option value="Regular">Regular</option>
                    <option value="Dañado">Dañado</option>
                  </select>
                </label>

                <label className="asignaciones-campo-completo">
                  Observaciones
                  <textarea
                    value={formulario.observaciones}
                    onChange={(evento) =>
                      actualizarCampo("observaciones", evento.target.value)
                    }
                    rows="3"
                    maxLength={1000}
                    placeholder="Detalles adicionales de la entrega..."
                  />
                </label>
              </div>

              <div className="asignaciones-modal-acciones">
                <button
                  type="button"
                  className="btn-cancelar-asignacion"
                  onClick={cerrarModalAsignacion}
                  disabled={cargando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="btn-guardar-asignacion"
                  disabled={cargando || activosDisponibles.length === 0}
                >
                  {cargando ? "Registrando..." : "Registrar asignación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modalFinalizacion && asignacionSeleccionada && (
        <div className="asignaciones-modal-fondo">
          <div
            className="asignaciones-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-finalizacion"
          >
            <div className="asignaciones-modal-encabezado">
              <div>
                <h3 id="titulo-modal-finalizacion">
                  {tipoFinalizacion === "Reasignación directa"
                    ? "Reasignar activo"
                    : "Recepción física por TI"}
                </h3>
                <p>
                  Activo:{" "}
                  <strong>
                    {asignacionSeleccionada.numeroInventario ??
                      asignacionSeleccionada.numero_inventario}
                  </strong>
                </p>
              </div>

              <button
                type="button"
                className="asignaciones-modal-cerrar"
                onClick={cerrarModalFinalizacion}
                disabled={cargando}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarFinalizacion}>
              <div className="asignaciones-form-grid">
                <label>
                  Fecha de operación *
                  <input
                    type="date"
                    value={formularioFinalizacion.fechaFinalizacion}
                    onChange={(evento) =>
                      actualizarCampoFinalizacion(
                        "fechaFinalizacion",
                        evento.target.value
                      )
                    }
                    min={obtenerFechaISO(
                      asignacionSeleccionada.fechaAsignacion ??
                        asignacionSeleccionada.fecha_asignacion
                    )}
                    max={fechaActual()}
                    required
                  />
                </label>

                {tipoFinalizacion === "Reasignación directa" && (
                  <label>
                    Nuevo colaborador *
                    <select
                      value={
                        formularioFinalizacion.id_colaborador_nuevo
                      }
                      onChange={(evento) =>
                        actualizarCampoFinalizacion(
                          "id_colaborador_nuevo",
                          evento.target.value
                        )
                      }
                      required
                    >
                      <option value="">Selecciona al nuevo colaborador</option>
                      {colaboradoresActivos
                        .filter(
                          (colaborador) =>
                            String(obtenerIdColaborador(colaborador)) !==
                            String(
                              asignacionSeleccionada.idColaborador ??
                                asignacionSeleccionada.id_colaborador
                            )
                        )
                        .map((colaborador) => (
                          <option
                            key={obtenerIdColaborador(colaborador)}
                            value={obtenerIdColaborador(colaborador)}
                            disabled={!obtenerIdDepartamento(colaborador)}
                          >
                            {obtenerNombreColaborador(colaborador)}
                            {!obtenerIdDepartamento(colaborador)
                              ? " — Sin departamento"
                              : ""}
                          </option>
                        ))}
                    </select>
                  </label>
                )}

                {tipoFinalizacion === "Recepción física por TI" && (
                  <label>
                    Condición de recepción *
                    <select
                      value={
                        formularioFinalizacion.condicionRecepcion
                      }
                      onChange={(evento) =>
                        actualizarCampoFinalizacion(
                          "condicionRecepcion",
                          evento.target.value
                        )
                      }
                      required
                    >
                      <option value="Bueno">Bueno</option>
                      <option value="Regular">Regular</option>
                      <option value="Dañado">Dañado</option>
                    </select>
                    <small className="campo-ayuda">
                      Si seleccionas Dañado, el backend cambiará el activo
                      a En mantenimiento. En los demás casos lo cambiará
                      a Disponible.
                    </small>
                  </label>
                )}

                <label className="asignaciones-campo-completo">
                  Motivo de la operación *
                  <textarea
                    value={
                      formularioFinalizacion.motivoFinalizacion
                    }
                    onChange={(evento) =>
                      actualizarCampoFinalizacion(
                        "motivoFinalizacion",
                        evento.target.value
                      )
                    }
                    rows="2"
                    maxLength={500}
                    required
                    placeholder={
                      tipoFinalizacion === "Reasignación directa"
                        ? "Indica el motivo de la reasignación..."
                        : "Indica el motivo de la recepción..."
                    }
                  />
                </label>

                <label className="asignaciones-campo-completo">
                  Observaciones adicionales
                  <textarea
                    value={
                      formularioFinalizacion.observacionesFinalizacion
                    }
                    onChange={(evento) =>
                      actualizarCampoFinalizacion(
                        "observacionesFinalizacion",
                        evento.target.value
                      )
                    }
                    rows="3"
                    maxLength={1000}
                    placeholder="Observaciones adicionales..."
                  />
                </label>
              </div>

              <div className="asignaciones-modal-acciones">
                <button
                  type="button"
                  className="btn-cancelar-asignacion"
                  onClick={cerrarModalFinalizacion}
                  disabled={cargando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="btn-guardar-asignacion"
                  disabled={cargando}
                >
                  {cargando
                    ? "Procesando..."
                    : tipoFinalizacion === "Reasignación directa"
                    ? "Confirmar reasignación"
                    : "Registrar recepción"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Asignaciones;
