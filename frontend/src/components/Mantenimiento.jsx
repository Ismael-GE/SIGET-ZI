
import { useEffect, useState } from "react";
import "./Mantenimiento.css";

import {
  registrarMantenimiento,
  actualizarMantenimiento,
  obtenerMantenimientos,
  obtenerTecnicos,
} from "../services/mantenimientosService";

import { obtenerActivos } from "../services/activosService";
import { obtenerMovimientosKardex } from "../services/asignacionesService";
import {
  registrarGasto,
  obtenerGastos as obtenerGastosSQL,
} from "../services/gastosService";

function Mantenimiento({
  usuario,
  equipos = [],
  incidencias = [],
  setEquipos,
  mantenimientos = [],
  setMantenimientos,
  gastosMantenimiento = [],
  setGastosMantenimiento,
  setMovimientosKardex,
  colaboradores = [],
}) {
  // ==========================================
  // TÉCNICOS AUTORIZADOS PARA MANTENIMIENTO
  // ==========================================

  const [tecnicos, setTecnicos] = useState([]);

  useEffect(() => {
    const cargarTecnicos = async () => {
      try {
        const datos = await obtenerTecnicos();
        setTecnicos(datos);
      } catch (error) {
        console.error("Error al cargar técnicos:", error);
        setTecnicos([]);
      }
    };

    cargarTecnicos();
  }, []);

  // ==========================================
  // FECHAS Y ESTADOS
  // ==========================================

  const obtenerFechaActual = () =>
    new Date().toISOString().split("T")[0];

  const fechaActual = obtenerFechaActual();

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [mensajeError, setMensajeError] = useState("");
  const [mensajeExito, setMensajeExito] = useState("");

  const [mantenimientoParaIniciar, setMantenimientoParaIniciar] =
    useState(null);

  const [mantenimientoSeleccionado, setMantenimientoSeleccionado] =
    useState(null);

  const [mostrarFormularioGasto, setMostrarFormularioGasto] =
    useState(false);

  const [gastoMantenimientoSeleccionado, setGastoMantenimientoSeleccionado] =
    useState(null);

  // ==========================================
  // FORMULARIO DE SOLICITUD
  // ==========================================

  const formularioInicial = {
    equipoId: "",
    id_incidencia: "",
    tipoMantenimiento: "Preventivo",
    fechaIngreso: fechaActual,
    descripcion: "",
    modalidad: "",
  };

  const [formulario, setFormulario] = useState(formularioInicial);

  // ==========================================
  // FORMULARIO DE INICIO
  // ==========================================

  const formularioInicioInicial = {
    tecnicoResponsable: "",
    refacciones: "",
    observaciones: "",
  };

  const [formularioInicio, setFormularioInicio] =
    useState(formularioInicioInicial);

  // ==========================================
  // FORMULARIO DE FINALIZACIÓN
  // ==========================================

  const formularioFinalInicial = {
    fechaFinalizacion: fechaActual,
    diagnosticoFinal: "",
    trabajoRealizado: "",
    refaccionesUtilizadas: "",
    condicionFinal: "",
    observacionesFinales: "",
  };

  const [formularioFinalizacion, setFormularioFinalizacion] =
    useState(formularioFinalInicial);

  // ==========================================
  // FORMULARIO DE GASTOS
  // ==========================================

  const gastoInicial = {
    tipo_gasto: "DIAGNOSTICO",
    concepto: "",
    descripcion: "",
    cantidad: "1",
    costo_unitario: "",
    descuento: "0",
    importe_impuesto: "0",
    fecha_gasto: fechaActual,
    numero_factura: "",
    cubierto_garantia: false,
  };

  const [formularioGasto, setFormularioGasto] = useState(gastoInicial);

  // ==========================================
  // ACTUALIZAR FORMULARIOS
  // ==========================================

  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
      ...(name === "equipoId" ? { id_incidencia: "" } : {}),
    }));

    setMensajeError("");
  };

  const actualizarCampoInicio = (e) => {
    const { name, value } = e.target;

    setFormularioInicio((anterior) => ({
      ...anterior,
      [name]: value,
    }));

    setMensajeError("");
  };

  const actualizarCampoFinalizacion = (e) => {
    const { name, value } = e.target;

    setFormularioFinalizacion((anterior) => ({
      ...anterior,
      [name]: value,
    }));

    setMensajeError("");
  };

  const actualizarCampoGasto = (e) => {
    const { name, value, type, checked } = e.target;

    setFormularioGasto((anterior) => ({
      ...anterior,
      [name]: type === "checkbox" ? checked : value,
    }));

    setMensajeError("");
  };

  // ==========================================
  // INCIDENCIAS DEL EQUIPO SELECCIONADO
  // ==========================================

  const incidenciasDelEquipo = incidencias.filter((incidencia) => {
    const estado = String(incidencia.estado_incidencia || "")
      .trim()
      .toLowerCase();

    return (
      String(incidencia.id_activo) === String(formulario.equipoId) &&
      estado !== "cerrada" &&
      estado !== "cancelada"
    );
  });

  // ==========================================
  // MENSAJES
  // ==========================================

  const mostrarError = (mensaje) => {
    setMensajeExito("");
    setMensajeError(mensaje);
  };

  const mostrarExito = (mensaje) => {
    setMensajeError("");
    setMensajeExito(mensaje);
  };

  // ==========================================
  // LIMPIAR FORMULARIOS
  // ==========================================

  const limpiarFormularioGasto = () => {
    setFormularioGasto({
      ...gastoInicial,
      fecha_gasto: obtenerFechaActual(),
    });
  };

  const limpiarFormularioSolicitud = () => {
    setFormulario({
      ...formularioInicial,
      fechaIngreso: obtenerFechaActual(),
    });
  };

  // ==========================================
  // CERRAR MODALES
  // ==========================================

  const cancelarFormulario = () => {
    setMostrarFormulario(false);
    limpiarFormularioSolicitud();
    setMensajeError("");
    setMensajeExito("");
  };

  const cerrarInicioMantenimiento = () => {
    setMantenimientoParaIniciar(null);
    setFormularioInicio(formularioInicioInicial);
    setMensajeError("");
  };

  const cerrarFormularioGasto = () => {
    setMostrarFormularioGasto(false);
    setGastoMantenimientoSeleccionado(null);
    limpiarFormularioGasto();
    setMensajeError("");
  };

  // ==========================================
  // ABRIR FORMULARIO DE GASTO
  // ==========================================

  const abrirFormularioGasto = (mantenimiento) => {
    if (!mantenimiento) {
      mostrarError("No se encontró el mantenimiento seleccionado.");
      return;
    }

    setGastoMantenimientoSeleccionado(mantenimiento);

    setFormularioGasto({
      ...gastoInicial,
      fecha_gasto: obtenerFechaActual(),
    });

    setMensajeError("");
    setMostrarFormularioGasto(true);
  };

  const cancelarFinalizacion = () => {
    setMantenimientoSeleccionado(null);

    setFormularioFinalizacion({
      ...formularioFinalInicial,
      fechaFinalizacion: obtenerFechaActual(),
    });

    setMensajeError("");
  };

  // ==========================================
  // REGISTRAR SOLICITUD
  // ==========================================

  const guardarMantenimiento = async (e) => {
    e.preventDefault();

    setMensajeError("");
    setMensajeExito("");

    const equipoSeleccionado = equipos.find(
      (equipo) =>
        String(equipo.id_activo) === String(formulario.equipoId)
    );

    if (!equipoSeleccionado) {
      mostrarError("Selecciona un equipo válido.");
      return;
    }

    if (equipoSeleccionado.estado_activo === "En mantenimiento") {
      mostrarError("Este equipo ya se encuentra en mantenimiento.");
      return;
    }

    if (
      !formulario.fechaIngreso ||
      !formulario.descripcion.trim() ||
      !formulario.modalidad
    ) {
      mostrarError("Completa todos los campos obligatorios.");
      return;
    }

    const incidenciaSeleccionada = formulario.id_incidencia
      ? incidencias.find((incidencia) => {
          const estado = String(incidencia.estado_incidencia || "")
            .trim()
            .toLowerCase();

          return (
            String(incidencia.id_incidencia) ===
              String(formulario.id_incidencia) &&
            String(incidencia.id_activo) ===
              String(equipoSeleccionado.id_activo) &&
            estado !== "cerrada" &&
            estado !== "cancelada"
          );
        })
      : null;

    if (formulario.id_incidencia && !incidenciaSeleccionada) {
      mostrarError(
        "La incidencia seleccionada no es válida para este equipo."
      );
      return;
    }

    if (!usuario?.id_usuario) {
      mostrarError("No se pudo identificar al usuario que registra.");
      return;
    }

    try {
      const resultado = await registrarMantenimiento({
        id_activo: equipoSeleccionado.id_activo,

        id_incidencia: incidenciaSeleccionada
          ? incidenciaSeleccionada.id_incidencia
          : null,

        tipo_mantenimiento: formulario.tipoMantenimiento,
        id_usuario_registro: Number(usuario.id_usuario),
        modalidad: formulario.modalidad,
        estado_mantenimiento: "Pendiente",
        fecha_solicitud: formulario.fechaIngreso,
        falla_reportada: formulario.descripcion.trim(),
      });

      const nuevoMantenimiento = {
        id: resultado.id_mantenimiento,
        equipoId: equipoSeleccionado.id_activo,

        id_incidencia: incidenciaSeleccionada
          ? incidenciaSeleccionada.id_incidencia
          : null,

        numeroInventario:
          equipoSeleccionado.numero_inventario ||
          equipoSeleccionado.numeroInventario ||
          "Sin número de inventario",

        tipoMantenimiento: formulario.tipoMantenimiento,
        modalidad: formulario.modalidad,
        fechaIngreso: formulario.fechaIngreso,
        descripcion: formulario.descripcion.trim(),
        tecnicoResponsable: "",
        refacciones: "",
        observaciones: "",
        estadoMantenimiento: "Pendiente",
        fechaInicio: "",
        fechaFinalizacion: "",
        diagnosticoFinal: "",
        trabajoRealizado: "",
        refaccionesUtilizadas: "",
        condicionFinal: "",
        observacionesFinales: "",
      };

      setMantenimientos((anteriores) => [
        nuevoMantenimiento,
        ...anteriores,
      ]);

      cancelarFormulario();

      mostrarExito(
        "Solicitud de mantenimiento guardada correctamente en la base de datos."
      );
    } catch (error) {
      console.error("Error al registrar mantenimiento:", error);

      mostrarError(
        error.message || "No se pudo registrar el mantenimiento."
      );
    }
  };

  // ==========================================
  // ABRIR FORMULARIO DE INICIO
  // ==========================================

  const abrirInicioMantenimiento = (mantenimiento) => {
    setMantenimientoParaIniciar(mantenimiento);
    setFormularioInicio(formularioInicioInicial);
    setMensajeError("");
    setMensajeExito("");
  };

  // ==========================================
  // INICIAR MANTENIMIENTO
  // ==========================================

  
  
const iniciarMantenimiento = async () => {
  if (!mantenimientoParaIniciar) {
    mostrarError("No se encontró el mantenimiento seleccionado.");
    return;
  }

  const {
    tecnicoResponsable,
    refacciones,
    observaciones,
  } = formularioInicio;

  if (!tecnicoResponsable) {
    mostrarError("Selecciona el técnico responsable.");
    return;
  }

  const idEquipo =
    mantenimientoParaIniciar.equipoId ??
    mantenimientoParaIniciar.id_activo;

  const equipo = equipos.find(
    (item) => String(item.id_activo) === String(idEquipo)
  );

  if (!equipo) {
    mostrarError("No se encontró el equipo relacionado con esta solicitud.");
    return;
  }

  if (equipo.estado_activo === "En mantenimiento") {
    mostrarError("Este equipo ya se encuentra en mantenimiento.");
    return;
  }

  const tecnicoSeleccionado = tecnicos.find(
    (t) => String(t.id_colaborador) === String(tecnicoResponsable)
  );

  if (!tecnicoSeleccionado) {
    mostrarError("El técnico seleccionado no es válido o no está autorizado.");
    return;
  }

  const fechaInicio = obtenerFechaActual();

  try {
    const resultado = await actualizarMantenimiento(
      mantenimientoParaIniciar.id,
      {
        modalidad: mantenimientoParaIniciar.modalidad,
        estado_mantenimiento: "En proceso",
        id_tecnico_interno: Number(tecnicoSeleccionado.id_colaborador),
        fecha_inicio: fechaInicio,
        observaciones: observaciones.trim(),
      }
    );

    console.log("RESPUESTA AL INICIAR MANTENIMIENTO:", resultado);

    setMantenimientos((anteriores) =>
      anteriores.map((item) =>
        String(item.id) === String(mantenimientoParaIniciar.id)
          ? {
              ...item,
              estadoMantenimiento: "En proceso",
              fechaInicio,
              tecnicoResponsable:
                `${tecnicoSeleccionado.nombre} ${tecnicoSeleccionado.apellidos}`.trim(),
              refacciones: refacciones.trim(),
              observaciones: observaciones.trim(),
            }
          : item
      )
    );

    // CERRAR INMEDIATAMENTE DESPUÉS DE CONFIRMAR EL GUARDADO
    setMantenimientoParaIniciar(null);
    setFormularioInicio({
      ...formularioInicioInicial,
    });
    setMensajeError("");

    mostrarExito("Mantenimiento iniciado y guardado correctamente.");

    // ACTUALIZAR LAS LISTAS SIN AFECTAR EL CIERRE DEL MODAL
    try {
      const [
        mantenimientosActualizados,
        activosActualizados,
        kardexActualizado,
      ] = await Promise.all([
        obtenerMantenimientos(),
        obtenerActivos(),
        obtenerMovimientosKardex(),
      ]);

      setMantenimientos(mantenimientosActualizados);
      setEquipos(activosActualizados);
      setMovimientosKardex(kardexActualizado);
    } catch (errorActualizacion) {
      console.error(
        "El mantenimiento se guardó, pero no se pudieron actualizar todas las listas:",
        errorActualizacion
      );
    }

  } catch (error) {
    console.error("ERROR AL INICIAR MANTENIMIENTO:", error);

    mostrarError(
      error.message || "No se pudo guardar el inicio del mantenimiento."
    );
  }
};


  // ==========================================
  // REGISTRAR GASTO
  // ==========================================

  const agregarGasto = async (e) => {
    e.preventDefault();

    if (!gastoMantenimientoSeleccionado) {
      mostrarError("Selecciona un mantenimiento para registrar el gasto.");
      return;
    }

    const {
      tipo_gasto,
      concepto,
      descripcion,
      cantidad,
      costo_unitario,
      descuento,
      importe_impuesto,
      fecha_gasto,
      numero_factura,
      cubierto_garantia,
    } = formularioGasto;

    const cantidadN = Number(cantidad);
    const costoN = Number(costo_unitario);
    const descuentoN = Number(descuento);
    const impuestoN = Number(importe_impuesto);

    const subtotal = cantidadN * costoN;

    if (
      !concepto.trim() ||
      !fecha_gasto ||
      !Number.isFinite(cantidadN) ||
      cantidadN <= 0 ||
      !Number.isFinite(costoN) ||
      costoN < 0 ||
      !Number.isFinite(descuentoN) ||
      descuentoN < 0 ||
      !Number.isFinite(impuestoN) ||
      impuestoN < 0 ||
      descuentoN > subtotal
    ) {
      mostrarError("Verifica el concepto, fecha y los importes del gasto.");
      return;
    }

    try {
      await registrarGasto({
        id_mantenimiento: gastoMantenimientoSeleccionado.id,
        tipo_gasto,
        concepto: concepto.trim(),
        descripcion: descripcion.trim(),
        cantidad: cantidadN,
        costo_unitario: costoN,
        descuento: descuentoN,
        importe_impuesto: impuestoN,
        fecha_gasto,
        numero_factura: numero_factura.trim(),
        cubierto_garantia: Boolean(cubierto_garantia),
      });

      setGastosMantenimiento(await obtenerGastosSQL());

      cerrarFormularioGasto();

      mostrarExito("Gasto guardado en SIS_GASTO_MANTENIMIENTO.");
    } catch (error) {
      mostrarError(
        error.message || "No fue posible guardar el gasto."
      );
    }
  };

  // ==========================================
  // FINALIZAR MANTENIMIENTO
  // ==========================================

  const finalizarMantenimiento = async (e) => {
    e.preventDefault();

    if (!mantenimientoSeleccionado) return;

    const {
      fechaFinalizacion,
      diagnosticoFinal,
      trabajoRealizado,
      refaccionesUtilizadas,
      condicionFinal,
      observacionesFinales,
    } = formularioFinalizacion;

    if (
      !fechaFinalizacion ||
      !diagnosticoFinal.trim() ||
      !trabajoRealizado.trim() ||
      !condicionFinal
    ) {
      mostrarError(
        "Completa la fecha, el diagnóstico, el trabajo realizado y la condición final."
      );
      return;
    }

    const fechaInicio =
      mantenimientoSeleccionado.fechaInicio ||
      mantenimientoSeleccionado.fechaIngreso;

    if (fechaFinalizacion < fechaInicio) {
      mostrarError(
        "La fecha de finalización no puede ser anterior al inicio del mantenimiento."
      );
      return;
    }

    const equipo = equipos.find(
      (item) =>
        String(item.id_activo) ===
        String(mantenimientoSeleccionado.equipoId)
    );

    if (!equipo) {
      mostrarError("No se encontró el equipo relacionado.");
      return;
    }

    const estadoEquipo =
      condicionFinal === "Dañado"
        ? "En mantenimiento"
        : "Disponible";

    const observacionesGuardadas = [
      observacionesFinales.trim(),
      `Refacciones utilizadas: ${
        refaccionesUtilizadas.trim() || "Ninguna especificada"
      }.`,
    ]
      .filter(Boolean)
      .join(" ");

    try {
      await actualizarMantenimiento(
        mantenimientoSeleccionado.id,
        {
          modalidad: mantenimientoSeleccionado.modalidad,
          estado_mantenimiento: "Finalizado",
          fecha_finalizacion: fechaFinalizacion,
          diagnostico: diagnosticoFinal.trim(),
          actividades_realizadas: trabajoRealizado.trim(),
          resultado: condicionFinal,
          observaciones: observacionesGuardadas,
        }
      );

      setMantenimientos((anteriores) =>
        anteriores.map((item) =>
          item.id === mantenimientoSeleccionado.id
            ? {
                ...item,
                estadoMantenimiento: "Finalizado",
                fechaFinalizacion,
                diagnosticoFinal: diagnosticoFinal.trim(),
                trabajoRealizado: trabajoRealizado.trim(),
                refaccionesUtilizadas: refaccionesUtilizadas.trim(),
                condicionFinal,
                observacionesFinales: observacionesFinales.trim(),
              }
            : item
        )
      );

      setEquipos((anteriores) =>
        anteriores.map((item) =>
          String(item.id_activo) === String(equipo.id_activo)
            ? {
                ...item,
                estado_activo: estadoEquipo,
              }
            : item
        )
      );

      setMantenimientos(await obtenerMantenimientos());
      setEquipos(await obtenerActivos());
      setMovimientosKardex(await obtenerMovimientosKardex());

      cancelarFinalizacion();

      mostrarExito(
        "Mantenimiento finalizado y guardado correctamente."
      );
    } catch (error) {
      console.error("Error al finalizar mantenimiento:", error);

      mostrarError(
        error.message || "No se pudo finalizar el mantenimiento."
      );
    }
  };

  // ==========================================
  // CALCULAR GASTOS
  // ==========================================

  const obtenerGastos = (idMantenimiento) =>
    gastosMantenimiento.filter(
      (gasto) =>
        String(gasto.id_mantenimiento) === String(idMantenimiento)
    );

  const calcularTotalGastos = (idMantenimiento) =>
    obtenerGastos(idMantenimiento).reduce(
      (total, gasto) => {
        const importe =
          gasto.importe_total !== undefined &&
          gasto.importe_total !== null
            ? Number(gasto.importe_total)
            : Number(gasto.cantidad) * Number(gasto.costo_unitario) -
              Number(gasto.descuento) +
              Number(gasto.importe_impuesto);

        return total + (Number(importe) || 0);
      },
      0
    );

  // ==========================================
  // INTERFAZ
  // ==========================================

  return (
    <section className="mantenimiento-container">
      <div className="section-heading">
        <div>
          <h2>Control de mantenimiento</h2>
          <p>
            Administración de solicitudes y mantenimientos preventivos y correctivos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMostrarFormulario(true);
            setMensajeError("");
            setMensajeExito("");
          }}
        >
          + Registrar solicitud
        </button>
      </div>

      {/* MENSAJES */}

      {mensajeError && (
        <p className="mensaje-error">{mensajeError}</p>
      )}

      {mensajeExito && (
        <p className="mensaje-exito">{mensajeExito}</p>
      )}

      {/* INDICADORES */}

      <div className="home-cards">
        <article className="summary-card">
          <h3>{mantenimientos.length}</h3>
          <p>Total de solicitudes</p>
        </article>

        <article className="summary-card">
          <h3>
            {
              mantenimientos.filter(
                (m) => m.estadoMantenimiento === "Pendiente"
              ).length
            }
          </h3>
          <p>Pendientes</p>
        </article>

        <article className="summary-card">
          <h3>
            {
              mantenimientos.filter(
                (m) => m.estadoMantenimiento === "En proceso"
              ).length
            }
          </h3>
          <p>En proceso</p>
        </article>

        <article className="summary-card">
          <h3>
            {
              mantenimientos.filter(
                (m) => m.estadoMantenimiento === "Finalizado"
              ).length
            }
          </h3>
          <p>Finalizados</p>
        </article>
      </div>

      {/* ===================================== */}
      {/* MODAL: NUEVA SOLICITUD */}
      {/* ===================================== */}

      {mostrarFormulario && (
        <div
          className="mantenimiento-modal-overlay"
          onClick={cancelarFormulario}
        >
          <div
            className="mantenimiento-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mantenimiento-modal-header">
              <h3>Nueva solicitud de mantenimiento</h3>

              <button
                type="button"
                className="mantenimiento-modal-cerrar"
                onClick={cancelarFormulario}
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarMantenimiento}>
              <div className="form-group">
                <label>Equipo *</label>

                <select
                  name="equipoId"
                  value={formulario.equipoId}
                  onChange={actualizarCampo}
                  required
                >
                  <option value="">Selecciona un equipo</option>

                  {equipos
                    .filter(
                      (equipo) =>
                        equipo.estado_activo !== "En mantenimiento"
                    )
                    .map((equipo) => (
                      <option
                        key={equipo.id_activo}
                        value={equipo.id_activo}
                      >
                        {equipo.numero_inventario ||
                          equipo.numeroInventario ||
                          equipo.id_activo}
                        {" - "}
                        {equipo.marca || "Equipo"}
                        {" "}
                        {equipo.modelo || ""}
                      </option>
                    ))}
                </select>
              </div>

              {/* SELECTOR DE INCIDENCIAS */}

              <div className="form-group">
                <label>Incidencia relacionada (opcional)</label>

                <select
                  name="id_incidencia"
                  value={formulario.id_incidencia}
                  onChange={actualizarCampo}
                  disabled={!formulario.equipoId}
                >
                  <option value="">
                    Sin incidencia relacionada
                  </option>

                  {incidenciasDelEquipo.map((incidencia) => (
                    <option
                      key={incidencia.id_incidencia}
                      value={incidencia.id_incidencia}
                    >
                      {incidencia.titulo} - {incidencia.prioridad}
                    </option>
                  ))}
                </select>

                {formulario.equipoId &&
                  incidenciasDelEquipo.length === 0 && (
                    <small>
                      Este equipo no tiene incidencias abiertas o en proceso.
                    </small>
                  )}
              </div>

              <div className="form-group">
                <label>Tipo de mantenimiento *</label>

                <select
                  name="tipoMantenimiento"
                  value={formulario.tipoMantenimiento}
                  onChange={actualizarCampo}
                >
                  <option value="Preventivo">Preventivo</option>
                  <option value="Correctivo">Correctivo</option>
                </select>
              </div>

              <div className="form-group">
                <label>Modalidad *</label>

                <select
                  name="modalidad"
                  value={formulario.modalidad}
                  onChange={actualizarCampo}
                  required
                >
                  <option value="">Selecciona una modalidad</option>
                  <option value="Interno">Interno</option>
                  <option value="Externo">Externo</option>
                </select>
              </div>

              <div className="form-group">
                <label>Fecha de solicitud *</label>

                <input
                  type="date"
                  name="fechaIngreso"
                  value={formulario.fechaIngreso}
                  onChange={actualizarCampo}
                  required
                />
              </div>

              <div className="form-group">
                <label>Descripción o motivo *</label>

                <textarea
                  name="descripcion"
                  value={formulario.descripcion}
                  onChange={actualizarCampo}
                  placeholder="Describe el problema o motivo de la solicitud"
                  required
                />
              </div>

              <div className="form-actions">
                <button type="button" onClick={cancelarFormulario}>
                  Cancelar
                </button>

                <button type="submit">
                  Registrar solicitud
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* MODAL: INICIAR MANTENIMIENTO */}
      {/* ===================================== */}

      {mantenimientoParaIniciar && (
        <div
          className="mantenimiento-modal-overlay"
          onClick={cerrarInicioMantenimiento}
        >
          <div
            className="mantenimiento-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mantenimiento-modal-header">
              <h3>Iniciar mantenimiento</h3>

              <button
                type="button"
                className="mantenimiento-modal-cerrar"
                onClick={cerrarInicioMantenimiento}
              >
                ×
              </button>
            </div>

            <p>
              Equipo:{" "}
              <strong>
                {mantenimientoParaIniciar.numeroInventario}
              </strong>
            </p>
            {mensajeError && (<p className="mensaje-error">{mensajeError} </p>)}

            <form onSubmit={(e) => {e.preventDefault();iniciarMantenimiento();}}>
              <div className="form-group">
                <label>Técnico responsable *</label>

                <select
                  name="tecnicoResponsable"
                  value={formularioInicio.tecnicoResponsable}
                  onChange={actualizarCampoInicio}
                  required
                >
                  <option value="">
                    Selecciona técnico de soporte
                  </option>

                  {tecnicos.map((t) => (
                    <option
                      key={t.id_usuario}
                      value={t.id_colaborador}
                    >
                      {t.nombre} {t.apellidos}
                    </option>
                  ))}
                </select>

                {tecnicos.length === 0 && (
                  <small>
                    No hay cuentas activas con rol de técnico de soporte disponibles.
                  </small>
                )}
              </div>

              <div className="form-group">
                <label>Refacciones y consumibles requeridos</label>

                <textarea
                  name="refacciones"
                  value={formularioInicio.refacciones}
                  onChange={actualizarCampoInicio}
                  placeholder="Materiales que se requieren"
                />
              </div>

              <div className="form-group">
                <label>Observaciones iniciales</label>

                <textarea
                  name="observaciones"
                  value={formularioInicio.observaciones}
                  onChange={actualizarCampoInicio}
                  placeholder="Información adicional"
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  onClick={cerrarInicioMantenimiento}
                >
                  Cancelar
                </button>
                <button type="submit">Confirmar inicio</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* MODAL: FINALIZAR MANTENIMIENTO */}
      {/* ===================================== */}

      {mantenimientoSeleccionado && (
        <div
          className="mantenimiento-modal-overlay"
          onClick={cancelarFinalizacion}
        >
          <div
            className="mantenimiento-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mantenimiento-modal-header">
              <h3>Finalizar mantenimiento</h3>

              <button
                type="button"
                className="mantenimiento-modal-cerrar"
                onClick={cancelarFinalizacion}
              >
                ×
              </button>
            </div>

            <p>
              Equipo:{" "}
              <strong>
                {mantenimientoSeleccionado.numeroInventario}
              </strong>
            </p>

            <form onSubmit={finalizarMantenimiento} noValidate>
              <div className="form-group">
                <label>Fecha de finalización *</label>

                <input
                  type="date"
                  name="fechaFinalizacion"
                  value={formularioFinalizacion.fechaFinalizacion}
                  min={
                    mantenimientoSeleccionado.fechaInicio ||
                    mantenimientoSeleccionado.fechaIngreso
                  }
                  onChange={actualizarCampoFinalizacion}
                  required
                />
              </div>

              <div className="form-group">
                <label>Diagnóstico final *</label>

                <textarea
                  name="diagnosticoFinal"
                  value={formularioFinalizacion.diagnosticoFinal}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Describe qué problema se encontró en el equipo"
                  required
                />
              </div>

              <div className="form-group">
                <label>Trabajo realizado *</label>

                <textarea
                  name="trabajoRealizado"
                  value={formularioFinalizacion.trabajoRealizado}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Describe las reparaciones, ajustes o actividades realizadas"
                  required
                />
              </div>

              <div className="form-group">
                <label>Refacciones y consumibles utilizados</label>

                <textarea
                  name="refaccionesUtilizadas"
                  value={formularioFinalizacion.refaccionesUtilizadas}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Indica las piezas o materiales utilizados"
                />
              </div>

              <div className="form-group">
                <label>Condición final del equipo *</label>

                <select
                  name="condicionFinal"
                  value={formularioFinalizacion.condicionFinal}
                  onChange={actualizarCampoFinalizacion}
                  required
                >
                  <option value="">Selecciona una condición</option>
                  <option value="Bueno">Bueno</option>
                  <option value="Regular">Regular</option>
                  <option value="Dañado">Dañado</option>
                </select>
              </div>

              <div className="form-group">
                <label>Observaciones finales</label>

                <textarea
                  name="observacionesFinales"
                  value={formularioFinalizacion.observacionesFinales}
                  onChange={actualizarCampoFinalizacion}
                  placeholder="Información adicional sobre el servicio"
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  onClick={cancelarFinalizacion}
                >
                  Cancelar
                </button>

                <button type="submit">
                  Guardar finalización
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* MODAL: REGISTRAR GASTOS */}
      {/* ===================================== */}

      {mostrarFormularioGasto && (
        <div
          className="mantenimiento-modal-overlay"
          onClick={cerrarFormularioGasto}
        >
          <div
            className="mantenimiento-modal mantenimiento-modal-amplio"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mantenimiento-modal-header">
              <h3>Registrar gasto del mantenimiento</h3>

              <button
                type="button"
                className="mantenimiento-modal-cerrar"
                onClick={cerrarFormularioGasto}
              >
                ×
              </button>
            </div>

            <form onSubmit={agregarGasto}>
              <div className="form-group">
                <label>Tipo de gasto *</label>

                <select
                  name="tipo_gasto"
                  value={formularioGasto.tipo_gasto}
                  onChange={actualizarCampoGasto}
                  required
                >
                  <option value="PIEZA">Pieza</option>
                  <option value="REPUESTO">Repuesto</option>
                  <option value="MANO_OBRA">Mano de obra</option>
                  <option value="DIAGNOSTICO">Diagnóstico</option>
                  <option value="TRASLADO">Traslado</option>
                  <option value="SERVICIO_EXTERNO">Servicio externo</option>
                  <option value="CONSUMIBLE">Consumible</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>

              <div className="form-group">
                <label>Concepto *</label>

                <input
                  type="text"
                  name="concepto"
                  value={formularioGasto.concepto}
                  onChange={actualizarCampoGasto}
                  placeholder="Ej. Cambio de disco duro"
                  required
                />
              </div>

              <div className="form-group">
                <label>Descripción</label>

                <textarea
                  name="descripcion"
                  value={formularioGasto.descripcion}
                  onChange={actualizarCampoGasto}
                  placeholder="Descripción del gasto"
                />
              </div>

              <div className="form-group">
                <label>Cantidad *</label>

                <input
                  type="number"
                  name="cantidad"
                  min="0.01"
                  step="0.01"
                  value={formularioGasto.cantidad}
                  onChange={actualizarCampoGasto}
                  required
                />
              </div>

              <div className="form-group">
                <label>Costo unitario *</label>

                <input
                  type="number"
                  name="costo_unitario"
                  min="0"
                  step="0.01"
                  value={formularioGasto.costo_unitario}
                  onChange={actualizarCampoGasto}
                  required
                />
              </div>

              <div className="form-group">
                <label>Descuento</label>

                <input
                  type="number"
                  name="descuento"
                  min="0"
                  step="0.01"
                  value={formularioGasto.descuento}
                  onChange={actualizarCampoGasto}
                />
              </div>

              <div className="form-group">
                <label>Impuesto</label>

                <input
                  type="number"
                  name="importe_impuesto"
                  min="0"
                  step="0.01"
                  value={formularioGasto.importe_impuesto}
                  onChange={actualizarCampoGasto}
                />
              </div>

              <div className="form-group">
                <label>Fecha del gasto *</label>

                <input
                  type="date"
                  name="fecha_gasto"
                  value={formularioGasto.fecha_gasto}
                  onChange={actualizarCampoGasto}
                  required
                />
              </div>

              <div className="form-group">
                <label>Número de factura</label>

                <input
                  type="text"
                  name="numero_factura"
                  value={formularioGasto.numero_factura}
                  onChange={actualizarCampoGasto}
                />
              </div>

              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    name="cubierto_garantia"
                    checked={formularioGasto.cubierto_garantia}
                    onChange={actualizarCampoGasto}
                  />
                  Cubierto por garantía
                </label>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  onClick={cerrarFormularioGasto}
                >
                  Cancelar
                </button>

                <button type="submit">
                  Guardar gasto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* HISTORIAL */}
      {/* ===================================== */}

      <div className="dashboard-panel">
        <h2>Historial de mantenimiento</h2>

        {mantenimientos.length === 0 ? (
          <div className="empty-state">
            <span>⚙</span>
            <p>Aún no hay solicitudes registradas.</p>
          </div>
        ) : (
          <div className="mantenimiento-lista">
            {mantenimientos.map((mantenimiento) => {
              const gastos = obtenerGastos(mantenimiento.id);

              const incidenciaRelacionada = incidencias.find(
                (incidencia) =>
                  String(incidencia.id_incidencia) ===
                    String(mantenimiento.id_incidencia) &&
                  String(incidencia.id_activo) ===
                    String(mantenimiento.equipoId)
              );

              return (
                <article
                  className="mantenimiento-registro"
                  key={mantenimiento.id}
                >
                  <div>
                    <strong>
                      {mantenimiento.numeroInventario}
                    </strong>

                    <p>{mantenimiento.descripcion}</p>

                    {mantenimiento.id_incidencia && (
                      <small>
                        Incidencia relacionada:{" "}
                        {incidenciaRelacionada
                          ? incidenciaRelacionada.titulo
                          : "Incidencia no disponible"}
                      </small>
                    )}

                    <small>
                      {mantenimiento.tipoMantenimiento}
                      {" · "}
                      {mantenimiento.fechaIngreso}
                    </small>

                    {mantenimiento.tecnicoResponsable && (
                      <small>
                        Técnico: {mantenimiento.tecnicoResponsable}
                      </small>
                    )}

                    {mantenimiento.estadoMantenimiento === "Finalizado" && (
                      <>
                        <small>
                          Diagnóstico: {mantenimiento.diagnosticoFinal}
                        </small>

                        <small>
                          Trabajo realizado: {mantenimiento.trabajoRealizado}
                        </small>

                        <small>
                          Condición final: {mantenimiento.condicionFinal}
                        </small>
                      </>
                    )}

                    <small>
                      Gastos registrados: {gastos.length}
                    </small>

                    <small>
                      Total de gastos:{" "}
                      {calcularTotalGastos(mantenimiento.id).toFixed(2)}
                    </small>
                  </div>

                  <div className="mantenimiento-acciones">
                    <span>
                      {mantenimiento.estadoMantenimiento}
                    </span>

                    {mantenimiento.estadoMantenimiento === "Pendiente" && (
                      <button
                        type="button"
                        onClick={() =>
                          abrirInicioMantenimiento(mantenimiento)
                        }
                      >
                        Iniciar mantenimiento
                      </button>
                    )}

                    {mantenimiento.estadoMantenimiento === "En proceso" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            abrirFormularioGasto(mantenimiento)
                          }
                        >
                          Registrar gasto
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMantenimientoSeleccionado(mantenimiento);

                            setFormularioFinalizacion({
                              ...formularioFinalInicial,
                              fechaFinalizacion: obtenerFechaActual(),
                            });

                            setMensajeError("");
                            setMensajeExito("");
                          }}
                        >
                          Finalizar
                        </button>
                      </>
                    )}

                    {mantenimiento.estadoMantenimiento === "Finalizado" && (
                      <button
                        type="button"
                        onClick={() =>
                          abrirFormularioGasto(mantenimiento)
                        }
                      >
                        Registrar gasto
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default Mantenimiento;
