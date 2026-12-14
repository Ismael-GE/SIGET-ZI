import { useEffect, useState } from "react";
 import {
  registrarIncidencia as registrarIncidenciaAPI,
  actualizarIncidencia as actualizarIncidenciaAPI,
  obtenerTecnicosIncidencias,
} from "../services/incidenciasService";
import "./Incidencias.css";

function Incidencias({
  equipos = [],
  incidencias = [],
  setIncidencias,
  usuario,
}) {
  const [mostrarModal, setMostrarModal] = useState(false);
  // Técnicos autorizados para atender incidencias
  const [tecnicos, setTecnicos] = useState([]);

  useEffect(() => {
    const cargarTecnicos = async () => {
      try {
        const datos = await obtenerTecnicosIncidencias();
        setTecnicos(datos);
      } catch (error) {
        console.error("Error al cargar técnicos:", error);
        alert("No fue posible cargar los técnicos de soporte.");
      }
    };

    cargarTecnicos();
  }, []);
  // Estado del formulario
  const [formulario, setFormulario] = useState({
    id_activo: "",
    id_usuario_tecnico: "",
    titulo: "",
    descripcion: "",
    prioridad: "Media",
    observaciones: "",
  });

  // Abrir formulario
  const abrirModal = () => {
    setMostrarModal(true);
  };

  // Cerrar formulario
  const cerrarModal = () => {
    setMostrarModal(false);
  };

  // Limpiar formulario
  const limpiarFormulario = () => {
    setFormulario({
      id_activo: "",
      titulo: "",
      descripcion: "",
      prioridad: "Media",
      observaciones: "",
    });
  };

  // Iniciar la atención de una incidencia

const iniciarAtencion = async (idIncidencia) => {
  const incidenciaActual = incidencias.find(
    (incidencia) =>
      String(incidencia.id_incidencia) === String(idIncidencia)
  );

  if (
    !incidenciaActual ||
    incidenciaActual.estado_incidencia !== "Abierta"
  ) {
    alert("Esta incidencia no está disponible para iniciar atención.");
    return;
  }

  try {
    const respuesta = await actualizarIncidenciaAPI(idIncidencia, {
      estado_incidencia: "En proceso",
      solucion: incidenciaActual.solucion || "",
    });

    setIncidencias((anteriores) =>
      anteriores.map((incidencia) =>
        String(incidencia.id_incidencia) === String(idIncidencia)
          ? respuesta.incidencia
          : incidencia
      )
    );

    alert("La atención de la incidencia ha comenzado.");
  } catch (error) {
    console.error("Error al iniciar atención:", error);
    alert(error.message || "No se pudo iniciar la atención.");
  }
};


  // Actualizar la solución
  const actualizarSolucion = (idIncidencia, nuevaSolucion) => {
    setIncidencias((anteriores) =>
      anteriores.map((incidencia) => {
        if (incidencia.id_incidencia !== idIncidencia) {
          return incidencia;
        }

        if (
          incidencia.estado_incidencia === "Cerrada" ||
          incidencia.estado_incidencia === "Cancelada"
        ) {
          return incidencia;
        }

        return {
          ...incidencia,
          solucion: nuevaSolucion,
        };
      })
    );
  };

  // Cerrar una incidencia

const cerrarIncidencia = async (idIncidencia) => {
  const incidenciaActual = incidencias.find(
    (incidencia) =>
      String(incidencia.id_incidencia) === String(idIncidencia)
  );

  if (
    !incidenciaActual ||
    incidenciaActual.estado_incidencia !== "En proceso"
  ) {
    alert("Esta incidencia no está disponible para cerrarse.");
    return;
  }

  const solucion = (incidenciaActual.solucion || "").trim();

  if (!solucion) {
    alert("Debes escribir la solución antes de cerrar la incidencia.");
    return;
  }

  const confirmar = window.confirm(
    "¿Estás seguro de que deseas cerrar esta incidencia?"
  );

  if (!confirmar) return;

  try {
    const respuesta = await actualizarIncidenciaAPI(idIncidencia, {
      estado_incidencia: "Cerrada",
      solucion,
    });

    setIncidencias((anteriores) =>
      anteriores.map((incidencia) =>
        String(incidencia.id_incidencia) === String(idIncidencia)
          ? respuesta.incidencia
          : incidencia
      )
    );

    alert("La incidencia se cerró correctamente.");
  } catch (error) {
    console.error("Error al cerrar incidencia:", error);
    alert(error.message || "No se pudo cerrar la incidencia.");
  }
};

  // Cancelar una incidencia
  const cancelarIncidencia = async (idIncidencia) => {
    const incidenciaActual = incidencias.find(
      (incidencia) =>
        String(incidencia.id_incidencia) === String(idIncidencia)
    );

    if (
      !incidenciaActual ||
      !["Abierta", "En proceso"].includes(
        incidenciaActual.estado_incidencia
      )
    ) {
      alert("Esta incidencia no se puede cancelar.");
      return;
    }

    const confirmar = window.confirm(
      "¿Estás seguro de que deseas cancelar esta incidencia? Esta acción quedará registrada en el Kardex."
    );

    if (!confirmar) return;

    try {
      const respuesta = await actualizarIncidenciaAPI(idIncidencia, {
        estado_incidencia: "Cancelada",
        solucion: incidenciaActual.solucion || "",
      });

      setIncidencias((anteriores) =>
        anteriores.map((incidencia) =>
          String(incidencia.id_incidencia) === String(idIncidencia)
            ? respuesta.incidencia
            : incidencia
        )
      );

      alert("La incidencia se canceló correctamente.");
    } catch (error) {
      console.error("Error al cancelar incidencia:", error);
      alert(error.message || "No se pudo cancelar la incidencia.");
    }
  };



  // Registrar una nueva incidencia

const registrarIncidencia = async (e) => {
  e.preventDefault();

  if (
    !formulario.id_activo ||
    !formulario.titulo.trim() ||
    !formulario.descripcion.trim()
  ) {
    alert("Completa el equipo, título y descripción de la incidencia.");
    return;
  }

  if (!usuario?.id_usuario) {
    alert("No se identificó al usuario que registra la incidencia. Cierra sesión e inicia nuevamente.");
    return;
  }

  const idActivo = Number(formulario.id_activo);
  if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
    alert("Selecciona un activo válido del inventario.");
    return;
  }

  try {
    const respuesta = await registrarIncidenciaAPI({
      id_activo: idActivo,
      id_colaborador_reporta: null,
      id_usuario_registro: Number(usuario.id_usuario),
      id_usuario_tecnico: formulario.id_usuario_tecnico
        ? Number(formulario.id_usuario_tecnico)
        : null,
      titulo: formulario.titulo.trim(),
      descripcion: formulario.descripcion.trim(),
      prioridad: formulario.prioridad,
      observaciones: formulario.observaciones.trim(),
    });

    setIncidencias((anteriores) => [
      respuesta.incidencia,
      ...anteriores,
    ]);

    limpiarFormulario();
    cerrarModal();

    alert("Incidencia registrada correctamente en la base de datos.");
  } catch (error) {
    console.error("Error al registrar incidencia:", error);
    alert(error.message || "No se pudo registrar la incidencia.");
  }
};


  return (
    <section className="incidencias-container">
      {/* ENCABEZADO */}
      <div className="incidencias-header">
        <div>
          <h2>Control de incidencias</h2>
          <p>
            Registro y seguimiento de fallas de los equipos tecnológicos.
          </p>
        </div>

        <button
          type="button"
          className="incidencias-btn-nueva"
          onClick={abrirModal}
        >
          <span>+</span> Registrar incidencia
        </button>
      </div>

      {/* RESUMEN DE INCIDENCIAS */}
      <div className="incidencias-resumen">
        <article className="resumen-total">
          <div className="resumen-icono">▤</div>
          <div>
            <h3>{incidencias.length}</h3>
            <p>Total de incidencias</p>
          </div>
        </article>

        <article className="resumen-abiertas">
          <div className="resumen-icono">!</div>
          <div>
            <h3>
              {
                incidencias.filter(
                  (incidencia) =>
                    incidencia.estado_incidencia === "Abierta"
                ).length
              }
            </h3>
            <p>Incidencias abiertas</p>
          </div>
        </article>

        <article className="resumen-proceso">
          <div className="resumen-icono">◷</div>
          <div>
            <h3>
              {
                incidencias.filter(
                  (incidencia) =>
                    incidencia.estado_incidencia === "En proceso"
                ).length
              }
            </h3>
            <p>En proceso</p>
          </div>
        </article>

        <article className="resumen-cerradas">
          <div className="resumen-icono">✓</div>
          <div>
            <h3>
              {
                incidencias.filter(
                  (incidencia) =>
                    incidencia.estado_incidencia === "Cerrada"
                ).length
              }
            </h3>
            <p>Incidencias cerradas</p>
          </div>
        </article>
      </div>

      {/* MODAL DE REGISTRO */}
      {mostrarModal && (
        <div
          className="incidencias-modal-overlay"
          onClick={cerrarModal}
        >
          <div
            className="incidencias-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="incidencias-modal-header">
              <div>
                <span className="incidencias-modal-etiqueta">
                  NUEVO REGISTRO
                </span>
                <h3>Registrar nueva incidencia</h3>
                <p>
                  Completa la información para reportar una falla o problema.
                </p>
              </div>

              <button
                type="button"
                className="incidencias-modal-cerrar"
                onClick={cerrarModal}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form
              className="incidencias-formulario"
              onSubmit={registrarIncidencia}
            >
              <div className="incidencias-formulario-contenido">
                <div className="form-group grupo-completo">
                  <label htmlFor="equipo-incidencia">
                    Equipo relacionado <span>*</span>
                  </label>

                  <select
                    id="equipo-incidencia"
                    value={formulario.id_activo}
                    required
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        id_activo: e.target.value,
                      })
                    }
                  >
                    <option value="">Selecciona un equipo</option>

                    {equipos.map((equipo) => (
                      <option key={equipo.id_activo} value={equipo.id_activo}>
                        {equipo.numero_inventario} - {equipo.marca}{" "}
                        {equipo.modelo}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group grupo-completo">
                  <label htmlFor="titulo-incidencia">
                    Título de la incidencia <span>*</span>
                  </label>

                <div className="form-group grupo-completo">
                  <label htmlFor="tecnico-incidencia">
                    Técnico responsable
                  </label>

                  <select
                    id="tecnico-incidencia"
                    value={formulario.id_usuario_tecnico}
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        id_usuario_tecnico: e.target.value,
                      })
                    }
                  >
                    <option value="">Sin asignar</option>

                    {tecnicos.map((tecnico) => (
                      <option
                        key={tecnico.id_usuario}
                        value={tecnico.id_usuario}
                      >
                        {tecnico.nombre} {tecnico.apellidos} ({tecnico.usuario})
                      </option>
                    ))}
                  </select>
                </div>

                  <input
                    id="titulo-incidencia"
                    type="text"
                    value={formulario.titulo}
                    placeholder="Ej. Equipo no enciende"
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        titulo: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="form-group grupo-completo">
                  <label htmlFor="descripcion-incidencia">
                    Descripción de la falla <span>*</span>
                  </label>

                  <textarea
                    id="descripcion-incidencia"
                    value={formulario.descripcion}
                    placeholder="Describe detalladamente el problema que presenta el equipo..."
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        descripcion: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="prioridad-incidencia">
                    Prioridad
                  </label>

                  <select
                    id="prioridad-incidencia"
                    value={formulario.prioridad}
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        prioridad: e.target.value,
                      })
                    }
                  >
                    <option value="Baja">Baja</option>
                    <option value="Media">Media</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="observaciones-incidencia">
                    Observaciones
                  </label>

                  <textarea
                    id="observaciones-incidencia"
                    className="observaciones-textarea"
                    value={formulario.observaciones}
                    placeholder="Información adicional..."
                    onChange={(e) =>
                      setFormulario({
                        ...formulario,
                        observaciones: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="incidencias-modal-footer">
                <p>
                  <span>*</span> Campos obligatorios
                </p>

                <div className="incidencias-modal-acciones">
                  <button
                    type="button"
                    className="incidencias-btn-cancelar"
                    onClick={cerrarModal}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="incidencias-btn-guardar"
                  >
                    Registrar incidencia
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TABLA DE INCIDENCIAS */}
      <div className="incidencias-tabla-contenedor">
        <div className="incidencias-tabla-header">
          <div>
            <h3>Incidencias registradas</h3>
            <p>Consulta y da seguimiento a los reportes registrados.</p>
          </div>

          <span className="incidencias-contador">
            {incidencias.length} registros
          </span>
        </div>

        {incidencias.length === 0 ? (
          <div className="incidencias-vacio">
            <div className="incidencias-vacio-icono">▤</div>
            <h4>No hay incidencias registradas</h4>
            <p>
              Cuando registres una incidencia, aparecerá en esta sección.
            </p>
          </div>
        ) : (
          <div className="tabla-scroll">
            <table className="incidencias-tabla">
              <thead>
                <tr>
                  <th>Equipo</th>
                  <th>Técnico responsable</th>
                  <th>Título</th>
                  <th>Prioridad</th>
                  <th>Fecha de reporte</th>
                  <th>Estado</th>
                  <th>Solución</th>
                  <th>Fecha de cierre</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {incidencias.map((incidencia) => {
                  const equipo = equipos.find(
                  (elemento) =>
                  String(elemento.id_activo ?? elemento.id) ===
                  String(incidencia.id_activo)
                  );

                  return (
                    <tr key={incidencia.id_incidencia}>
                      <td className="incidencia-equipo">
                        {equipo
                          ? equipo.numero_inventario
                          : "Equipo no encontrado"}
                      </td>

                      <td className="incidencia-titulo">
                        {incidencia.titulo}
                      </td>
                      <td>
                        {incidencia.nombre_tecnico
                          ? `${incidencia.nombre_tecnico} ${incidencia.apellidos_tecnico || ""}`
                          : "Sin asignar"}
                      </td>
                      <td>
                        <span
                          className={`prioridad-incidencia prioridad-${incidencia.prioridad
                            .toLowerCase()
                            .replace("í", "i")}`}
                        >
                          {incidencia.prioridad}
                        </span>
                      </td>

                      <td>
                        {new Date(
                          incidencia.fecha_reporte
                        ).toLocaleDateString("es-MX")}
                      </td>

                      <td>
                        <span
                          className={`estado-incidencia ${incidencia.estado_incidencia
                            .toLowerCase()
                            .replace(" ", "-")}`}
                        >
                          {incidencia.estado_incidencia}
                        </span>
                      </td>

                      <td>
                        <textarea
                          className="incidencia-solucion"
                          value={incidencia.solucion || ""}
                          placeholder="Describe la solución..."
                          disabled={
                            incidencia.estado_incidencia === "Cerrada" ||
                            incidencia.estado_incidencia === "Cancelada"
                          }
                          onChange={(e) =>
                            actualizarSolucion(
                              incidencia.id_incidencia,
                              e.target.value
                            )
                          }
                        />
                      </td>

                      <td>
                        {incidencia.fecha_cierre
                          ? new Date(
                              incidencia.fecha_cierre
                            ).toLocaleDateString("es-MX")
                          : "Pendiente"}
                      </td>

                      <td>
                        <div className="incidencia-acciones">
                          {incidencia.estado_incidencia === "Abierta" && (
                            <button
                              type="button"
                              className="btn-iniciar-atencion"
                              onClick={() =>
                                iniciarAtencion(incidencia.id_incidencia)
                              }
                            >
                              Iniciar atención
                            </button>
                          )}

                          {incidencia.estado_incidencia === "En proceso" && (
                            <button
                              type="button"
                              className="btn-cerrar-incidencia"
                              onClick={() =>
                                cerrarIncidencia(incidencia.id_incidencia)
                              }
                            >
                              Cerrar incidencia
                            </button>
                            
                          )}
                          {(incidencia.estado_incidencia === "Abierta" || incidencia.estado_incidencia === "En proceso") && (
                          <button
                          type="button"
                          className="incidencias-btn-cancelar"
                          onClick={() => cancelarIncidencia(incidencia.id_incidencia)}
                          >
                         Cancelar incidencia
                        </button>
                        )}
                          {(incidencia.estado_incidencia === "Cerrada" ||
                            incidencia.estado_incidencia === "Cancelada") && (
                            <span className="incidencia-sin-acciones">
                              Sin acciones disponibles
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default Incidencias;