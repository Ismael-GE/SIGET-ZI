
import { useState } from "react";
import {
  registrarInstalacion,
  actualizarInstalacion,
  obtenerInstalaciones,
  obtenerClaveInstalacion,
  obtenerLicenciasSoftware,
} from "../services/administracionService";
import { obtenerMovimientosKardex } from "../services/asignacionesService";
import "./InstalacionesSoftware.css";

function fechaLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function convertirFecha(fecha) {
  return fecha ? String(fecha).substring(0, 10) : "";
}

function InstalacionesSoftware({
  equipos = [],
  instalaciones = [],
  setInstalaciones,
  licencias = [],
  setLicencias,
  setMovimientosKardex,
}) {
  const formularioInicial = {
    id_activo: "",
    id_licencia: "",
    nombre: "",
    fabricante: "",
    version: "",
    arquitectura: "",
    tipo_licencia: "",
    clave_protegida: "",
    fecha_instalacion: "",
    fecha_vencimiento: "",
    fecha_retiro: "",
    estado_instalacion: "Activa",
  };

  const [formulario, setFormulario] = useState(formularioInicial);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [idEdicion, setIdEdicion] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);

  const [claveVisible, setClaveVisible] = useState(null);
  const [cargandoClaveId, setCargandoClaveId] = useState(null);
  const [errorClave, setErrorClave] = useState(null);

  const esEdicion = idEdicion !== null;
  const tieneLicenciaVinculada = Boolean(formulario.id_licencia);

  const licenciasDisponibles = licencias.filter((licencia) => {
    const disponible =
      String(licencia.estado_licencia || "").toLowerCase() === "disponible";

    const noVencida =
      !licencia.fecha_vencimiento ||
      convertirFecha(licencia.fecha_vencimiento) >= fechaLocal();

    const esLicenciaActual =
      esEdicion &&
      String(licencia.id_licencia) === String(formulario.id_licencia);

    return (disponible && noVencida) || esLicenciaActual;
  });

  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

const actualizarInventarios = async () => {
  const resultados = await Promise.allSettled([
    obtenerInstalaciones(),
    obtenerLicenciasSoftware(),
    setMovimientosKardex
      ? obtenerMovimientosKardex()
      : Promise.resolve(null),
  ]);

  const [resultadoInstalaciones, resultadoLicencias, resultadoKardex] =
    resultados;

  if (resultadoInstalaciones.status === "fulfilled") {
    setInstalaciones(resultadoInstalaciones.value);
  } else {
    console.error(
      "No se pudieron actualizar las instalaciones:",
      resultadoInstalaciones.reason
    );
  }

  if (resultadoLicencias.status === "fulfilled" && setLicencias) {
    setLicencias(resultadoLicencias.value);
  } else if (resultadoLicencias.status === "rejected") {
    console.error(
      "No se pudo actualizar el inventario de licencias:",
      resultadoLicencias.reason
    );
  }

  if (resultadoKardex.status === "fulfilled" && setMovimientosKardex) {
    setMovimientosKardex(resultadoKardex.value);
  } else if (resultadoKardex.status === "rejected") {
    console.error(
      "No se pudo actualizar el Kardex:",
      resultadoKardex.reason
    );
  }
};

  const abrirFormulario = () => {
    setFormulario({
      ...formularioInicial,
      fecha_instalacion: fechaLocal(),
    });
    setIdEdicion(null);
    setMensaje("");
    setClaveVisible(null);
    setErrorClave(null);
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setFormulario(formularioInicial);
    setIdEdicion(null);
    setMensaje("");
    setMostrarFormulario(false);
  };

  const seleccionarLicencia = (e) => {
    const idLicencia = e.target.value;

    if (!idLicencia) {
      setFormulario((actual) => ({
        ...actual,
        id_licencia: "",
        nombre: "",
        fabricante: "",
        version: "",
        tipo_licencia: "",
        fecha_vencimiento: "",
        clave_protegida: "",
      }));
      return;
    }

    const licencia = licencias.find(
      (item) => String(item.id_licencia) === String(idLicencia)
    );

    if (!licencia) {
      setMensaje("No se encontró la licencia seleccionada.");
      return;
    }

    setFormulario((actual) => ({
      ...actual,
      id_licencia: idLicencia,
      nombre: licencia.nombre_software || "",
      fabricante: licencia.fabricante || "",
      version: licencia.version || "",
      tipo_licencia: licencia.tipo_licencia || "",
      fecha_vencimiento: convertirFecha(licencia.fecha_vencimiento),
      clave_protegida: "",
    }));

    setMensaje("");
  };

  const consultarClave = async (id) => {
    if (claveVisible?.id === id) {
      setClaveVisible(null);
      setErrorClave(null);
      return;
    }

    setClaveVisible(null);
    setErrorClave(null);
    setCargandoClaveId(id);

    try {
      const respuesta = await obtenerClaveInstalacion(id);

      setClaveVisible({
        id,
        clave: respuesta.clave,
      });
    } catch (error) {
      setErrorClave({
        id,
        mensaje: error.message || "No se pudo consultar la clave.",
      });
    } finally {
      setCargandoClaveId(null);
    }
  };

  const guardarInstalacion = async (e) => {
    e.preventDefault();
    setMensaje("");

    if (
      !formulario.id_activo ||
      !formulario.nombre.trim() ||
      !formulario.fecha_instalacion ||
      !formulario.estado_instalacion
    ) {
      setMensaje("Completa los campos obligatorios.");
      return;
    }

    if (
      formulario.fecha_vencimiento &&
      formulario.fecha_vencimiento < formulario.fecha_instalacion
    ) {
      setMensaje(
        "La fecha de vencimiento no puede ser anterior a la instalación."
      );
      return;
    }

    if (
      formulario.estado_instalacion === "Retirada" &&
      !formulario.fecha_retiro
    ) {
      setMensaje("Registra la fecha de retiro de la instalación.");
      return;
    }

    if (
      formulario.fecha_retiro &&
      formulario.fecha_retiro < formulario.fecha_instalacion
    ) {
      setMensaje(
        "La fecha de retiro no puede ser anterior a la instalación."
      );
      return;
    }

if (!esEdicion && formulario.id_licencia) {
  const licencia = licencias.find(
    (item) => String(item.id_licencia) === String(formulario.id_licencia)
  );

if (
  !licencia ||
  String(licencia.estado_licencia || "").trim().toLowerCase() !==
    "disponible"
) {
  setMensaje("La licencia seleccionada ya no está disponible.");
  return;
}

  if (
    licencia.fecha_vencimiento &&
    convertirFecha(licencia.fecha_vencimiento) < fechaLocal()
  ) {
    setMensaje("No puedes instalar software con una licencia vencida.");
    return;
  }
}

    const datos = {
      ...formulario,
      id_activo: Number(formulario.id_activo),
      id_licencia: formulario.id_licencia
        ? Number(formulario.id_licencia)
        : null,
      fecha_retiro:
        formulario.estado_instalacion === "Retirada"
          ? formulario.fecha_retiro
          : null,
    };

    try {
      setGuardando(true);

      if (esEdicion) {
        await actualizarInstalacion(idEdicion, datos);
      } else {
        await registrarInstalacion(datos);
      }

      await actualizarInventarios();

      setClaveVisible(null);
      cerrarFormulario();
    } catch (error) {
      setMensaje(error.message || "No fue posible guardar la instalación.");
    } finally {
      setGuardando(false);
    }
  };

  const editarInstalacion = (instalacion) => {
    setFormulario({
      id_activo: instalacion.id_activo ?? "",
      id_licencia: instalacion.id_licencia ?? "",
      nombre: instalacion.nombre ?? "",
      fabricante: instalacion.fabricante ?? "",
      version: instalacion.version ?? "",
      arquitectura: instalacion.arquitectura ?? "",
      tipo_licencia: instalacion.tipo_licencia ?? "",
      clave_protegida: "",
      fecha_instalacion: convertirFecha(instalacion.fecha_instalacion),
      fecha_vencimiento: convertirFecha(instalacion.fecha_vencimiento),
      fecha_retiro: convertirFecha(instalacion.fecha_retiro),
      estado_instalacion: instalacion.estado_instalacion ?? "Activa",
    });

    setIdEdicion(instalacion.id);
    setMensaje("");
    setClaveVisible(null);
    setMostrarFormulario(true);
  };

  const cambiarEstadoInstalacion = (instalacion, nuevoEstado) => {
    setFormulario({
      id_activo: instalacion.id_activo ?? "",
      id_licencia: instalacion.id_licencia ?? "",
      nombre: instalacion.nombre ?? "",
      fabricante: instalacion.fabricante ?? "",
      version: instalacion.version ?? "",
      arquitectura: instalacion.arquitectura ?? "",
      tipo_licencia: instalacion.tipo_licencia ?? "",
      clave_protegida: "",
      fecha_instalacion: convertirFecha(instalacion.fecha_instalacion),
      fecha_vencimiento: convertirFecha(instalacion.fecha_vencimiento),
      fecha_retiro:
        nuevoEstado === "Retirada"
          ? fechaLocal()
          : "",
      estado_instalacion: nuevoEstado,
    });

    setIdEdicion(instalacion.id);
    setMensaje("");
    setClaveVisible(null);
    setMostrarFormulario(true);
  };

  const obtenerEquipo = (idActivo) =>
    equipos.find(
      (equipo) =>
        String(equipo.id) === String(idActivo) ||
        String(equipo.id_activo) === String(idActivo)
    );

  const instalacionesFiltradas = instalaciones.filter((instalacion) => {
    const termino = busqueda.toLowerCase();
    const equipo = obtenerEquipo(instalacion.id_activo);

    return (
      (instalacion.nombre || "").toLowerCase().includes(termino) ||
      (instalacion.fabricante || "").toLowerCase().includes(termino) ||
      (instalacion.version || "").toLowerCase().includes(termino) ||
      (equipo?.numero_inventario || "").toLowerCase().includes(termino)
    );
  });

  return (
    <section className="instalaciones-page">
      <div className="instalaciones-encabezado">
        <div>
          <h2>Instalaciones de software</h2>
          <p>
            Administra los programas instalados en los activos tecnológicos.
          </p>
        </div>

        <button
          className="btn-nueva-instalacion"
          onClick={abrirFormulario}
        >
          + Nueva instalación
        </button>
      </div>

      <div className="instalaciones-resumen">
        <article className="instalacion-indicador">
          <span>Total de instalaciones</span>
          <strong>{instalaciones.length}</strong>
        </article>

        <article className="instalacion-indicador">
          <span>Instalaciones activas</span>
          <strong>
            {
              instalaciones.filter(
                (item) => item.estado_instalacion === "Activa"
              ).length
            }
          </strong>
        </article>

        <article className="instalacion-indicador">
          <span>Instalaciones retiradas</span>
          <strong>
            {
              instalaciones.filter(
                (item) => item.estado_instalacion === "Retirada"
              ).length
            }
          </strong>
        </article>
      </div>

      <div className="instalaciones-tabla-contenedor">
        <div className="instalaciones-busqueda">
          <input
            type="text"
            placeholder="Buscar por programa, fabricante, versión o inventario..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <table className="instalaciones-tabla">
          <thead>
            <tr>
              <th>Equipo</th>
              <th>Software</th>
              <th>Fabricante</th>
              <th>Versión</th>
              <th>Fecha de instalación</th>
              <th>Estado</th>
              <th>Licencia</th>
              <th>Clave</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {instalacionesFiltradas.length > 0 ? (
              instalacionesFiltradas.map((instalacion) => {
                const equipo = obtenerEquipo(instalacion.id_activo);

                return (
                  <tr key={instalacion.id}>
                    <td>
                      {equipo?.numero_inventario || "Equipo no encontrado"}
                    </td>

                    <td>{instalacion.nombre}</td>
                    <td>{instalacion.fabricante || "No especificado"}</td>
                    <td>{instalacion.version || "No especificada"}</td>
                    <td>{convertirFecha(instalacion.fecha_instalacion)}</td>

                    <td>
                      <span className="estado-instalacion">
                        {instalacion.estado_instalacion}
                      </span>
                    </td>

                    <td>
                      {instalacion.id_licencia
                        ? `Licencia #${instalacion.id_licencia}`
                        : "Registro histórico / sin vínculo"}
                    </td>

                    <td>
                      {instalacion.clave_registrada === true ||
                      instalacion.clave_registrada === 1 ? (
                        <div>
                          <span className="estado-instalacion">
                            Registrada y protegida
                          </span>

                          <button
                            type="button"
                            onClick={() => consultarClave(instalacion.id)}
                            disabled={cargandoClaveId === instalacion.id}
                          >
                            {cargandoClaveId === instalacion.id
                              ? "Consultando..."
                              : claveVisible?.id === instalacion.id
                              ? "Ocultar clave"
                              : "Ver clave"}
                          </button>

                          {claveVisible?.id === instalacion.id && (
                            <p>
                              <strong>Clave:</strong> {claveVisible.clave}
                            </p>
                          )}

                          {errorClave?.id === instalacion.id && (
                            <p className="mensaje-instalacion">
                              {errorClave.mensaje}
                            </p>
                          )}
                        </div>
                      ) : (
                        "Sin clave registrada"
                      )}
                    </td>

                    <td>
                      <div className="instalaciones-acciones">
                        <button
                          className="btn-editar-instalacion"
                          onClick={() => editarInstalacion(instalacion)}
                        >
                          Editar
                        </button>

                        {instalacion.estado_instalacion === "Activa" ? (
                          <button
                            className="btn-eliminar-instalacion"
                            onClick={() =>
                              cambiarEstadoInstalacion(
                                instalacion,
                                "Retirada"
                              )
                            }
                          >
                            Retirar
                          </button>
                        ) : (
                          <button
                            className="btn-editar-instalacion"
                            onClick={() =>
                              cambiarEstadoInstalacion(
                                instalacion,
                                "Activa"
                              )
                            }
                          >
                            Reactivar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="9" className="sin-instalaciones">
                  {busqueda
                    ? "No se encontraron instalaciones."
                    : "Aún no hay instalaciones registradas."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {mostrarFormulario && (
        <div className="instalaciones-modal-fondo">
          <div className="instalaciones-modal">
            <div className="instalaciones-modal-encabezado">
              <h2>
                {esEdicion ? "Editar instalación" : "Nueva instalación"}
              </h2>

              <button type="button" onClick={cerrarFormulario}>
                ×
              </button>
            </div>

            <form onSubmit={guardarInstalacion}>
              <h3>Información del activo y software</h3>

              <div className="instalaciones-form-grid">
                <div>
                  <label>Activo *</label>
                  <select
                    name="id_activo"
                    value={formulario.id_activo}
                    onChange={actualizarCampo}
                    disabled={esEdicion}
                    required
                  >
                    <option value="">Selecciona un equipo</option>

                    {equipos.map((equipo) => (
                      <option
                        key={equipo.id ?? equipo.id_activo}
                        value={equipo.id ?? equipo.id_activo}
                      >
                        {equipo.numero_inventario || "Sin inventario"} -{" "}
                        {equipo.marca || ""} {equipo.modelo || ""}
                      </option>
                    ))}
                  </select>
                </div>

                {!esEdicion && (
                  <div>
                    <label>Licencia del inventario</label>
                    <select
                      name="id_licencia"
                      value={formulario.id_licencia}
                      onChange={seleccionarLicencia}
                    >
                      <option value="">
                        Sin vincular licencia del inventario
                      </option>

                      {licenciasDisponibles.map((licencia) => (
                        <option
                          key={licencia.id_licencia}
                          value={licencia.id_licencia}
                        >
                          {licencia.nombre_software} - Licencia #
                          {licencia.id_licencia}
                        </option>
                      ))}
                    </select>
                    <small>
                      Solo aparecen licencias disponibles y no vencidas.
                    </small>
                  </div>
                )}

                {esEdicion && tieneLicenciaVinculada && (
                  <div>
                    <label>Licencia vinculada</label>
                    <input
                      value={`Licencia #${formulario.id_licencia}`}
                      disabled
                    />
                    <small>
                      La licencia vinculada no se puede cambiar desde la
                      edición de la instalación.
                    </small>
                  </div>
                )}

                <div>
                  <label>Nombre del software *</label>
                  <input
                    name="nombre"
                    value={formulario.nombre}
                    onChange={actualizarCampo}
                    placeholder="Nombre del programa"
                    disabled={tieneLicenciaVinculada}
                    required
                  />
                </div>

                <div>
                  <label>Fabricante</label>
                  <input
                    name="fabricante"
                    value={formulario.fabricante}
                    onChange={actualizarCampo}
                    placeholder="Fabricante"
                    disabled={tieneLicenciaVinculada}
                  />
                </div>

                <div>
                  <label>Versión</label>
                  <input
                    name="version"
                    value={formulario.version}
                    onChange={actualizarCampo}
                    placeholder="Versión del software"
                    disabled={tieneLicenciaVinculada}
                  />
                </div>

                <div>
                  <label>Arquitectura</label>
                  <input
                    name="arquitectura"
                    value={formulario.arquitectura}
                    onChange={actualizarCampo}
                    placeholder="Ej. 32 bits o 64 bits"
                  />
                </div>

                <div>
                  <label>Tipo de licencia</label>
                  <input
                    name="tipo_licencia"
                    value={formulario.tipo_licencia}
                    onChange={actualizarCampo}
                    placeholder="Tipo de licencia"
                    disabled={tieneLicenciaVinculada}
                  />
                </div>

                {!tieneLicenciaVinculada && (
                  <div>
                    <label>Clave de licencia</label>
                    <input
                      type="password"
                      name="clave_protegida"
                      value={formulario.clave_protegida}
                      onChange={actualizarCampo}
                      placeholder={
                        esEdicion
                          ? "Vacío para conservar la clave actual"
                          : "Clave histórica o independiente"
                      }
                      autoComplete="new-password"
                    />
                    <small>
                      Si seleccionas una licencia del inventario, no necesitas
                      capturar su clave aquí.
                    </small>
                  </div>
                )}

                <div>
                  <label>Estado de instalación *</label>
                  <select
                    name="estado_instalacion"
                    value={formulario.estado_instalacion}
                    onChange={actualizarCampo}
                    required
                  >
                    <option value="Activa">Activa</option>
                    <option value="Retirada">Retirada</option>
                  </select>
                </div>
              </div>

              <h3>Fechas de instalación</h3>

              <div className="instalaciones-form-grid">
                <div>
                  <label>Fecha de instalación *</label>
                  <input
                    type="date"
                    name="fecha_instalacion"
                    value={formulario.fecha_instalacion}
                    onChange={actualizarCampo}
                    disabled={esEdicion}
                    required
                  />
                </div>

                <div>
                  <label>Fecha de vencimiento</label>
                  <input
                    type="date"
                    name="fecha_vencimiento"
                    value={formulario.fecha_vencimiento}
                    onChange={actualizarCampo}
                    disabled={esEdicion || tieneLicenciaVinculada}
                  />
                </div>

                {formulario.estado_instalacion === "Retirada" && (
                  <div>
                    <label>Fecha de retiro *</label>
                    <input
                      type="date"
                      name="fecha_retiro"
                      value={formulario.fecha_retiro}
                      onChange={actualizarCampo}
                      required
                    />
                  </div>
                )}
              </div>

              {mensaje && (
                <p className="mensaje-instalacion">{mensaje}</p>
              )}

              <div className="instalaciones-modal-acciones">
                <button
                  type="button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                >
                  Cancelar
                </button>

                <button type="submit" disabled={guardando}>
                  {guardando
                    ? "Guardando..."
                    : esEdicion
                    ? "Guardar cambios"
                    : "Registrar instalación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default InstalacionesSoftware;
