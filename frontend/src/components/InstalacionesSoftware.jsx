
import { useState } from "react";
import {
  registrarInstalacion,
  actualizarInstalacion,
  eliminarInstalacion as eliminarInstalacionSQL,
  obtenerInstalaciones,
  obtenerClaveInstalacion,
} from "../services/administracionService";
import { obtenerMovimientosKardex } from "../services/asignacionesService";
import "./InstalacionesSoftware.css";

function InstalacionesSoftware({
  equipos = [],
  instalaciones = [],
  setInstalaciones,
  setMovimientosKardex,
}) {
  const formularioInicial = {
    id_activo: "",
    nombre: "",
    fabricante: "",
    version: "",
    arquitectura: "",
    tipo_licencia: "",
    clave_protegida: "",
    fecha_instalacion: "",
    fecha_vencimiento: "",
    fecha_retiro: "",
    estado_instalacion: "",
  };

  const [formulario, setFormulario] = useState(formularioInicial);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [idEdicion, setIdEdicion] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Estados para consultar las claves de licencia
  const [claveVisible, setClaveVisible] = useState(null);
  const [cargandoClaveId, setCargandoClaveId] = useState(null);
  const [errorClave, setErrorClave] = useState(null);

  // Consultar u ocultar una clave de licencia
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

  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

  const abrirFormulario = () => {
    setFormulario(formularioInicial);
    setIdEdicion(null);
    setMensaje("");
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setFormulario(formularioInicial);
    setIdEdicion(null);
    setMensaje("");
    setMostrarFormulario(false);
  };

  const guardarInstalacion = async (e) => {
    e.preventDefault();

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
      formulario.fecha_retiro &&
      formulario.fecha_retiro < formulario.fecha_instalacion
    ) {
      setMensaje(
        "La fecha de retiro no puede ser anterior a la instalación."
      );
      return;
    }

    if (
      formulario.estado_instalacion === "Retirada" &&
      !formulario.fecha_retiro
    ) {
      setMensaje(
        "Registra la fecha de retiro cuando la instalación esté retirada."
      );
      return;
    }

    try {
      if (idEdicion !== null) {
        await actualizarInstalacion(idEdicion, formulario);
      } else {
        await registrarInstalacion(formulario);
      }

      setInstalaciones(await obtenerInstalaciones());

      if (setMovimientosKardex) {
        setMovimientosKardex(await obtenerMovimientosKardex());
      }

      setClaveVisible(null);
      cerrarFormulario();
    } catch (error) {
      setMensaje(error.message || "No fue posible guardar la instalación.");
    }
  };

  
  const editarInstalacion = (instalacion) => {
  const convertirFecha = (fecha) => {
    if (!fecha) return "";

    return String(fecha).substring(0, 10);
  };

  setFormulario({
    id_activo: instalacion.id_activo ?? "",
    nombre: instalacion.nombre ?? "",
    fabricante: instalacion.fabricante ?? "",
    version: instalacion.version ?? "",
    arquitectura: instalacion.arquitectura ?? "",
    tipo_licencia: instalacion.tipo_licencia ?? "",
    clave_protegida: "",
    fecha_instalacion: convertirFecha(instalacion.fecha_instalacion),
    fecha_vencimiento: convertirFecha(instalacion.fecha_vencimiento),
    fecha_retiro: convertirFecha(instalacion.fecha_retiro),
    estado_instalacion: instalacion.estado_instalacion ?? "",
  });

  setIdEdicion(instalacion.id);
  setMensaje("");
  setMostrarFormulario(true);
};


  const eliminarInstalacion = async (id) => {
    const confirmar = window.confirm(
      "¿Estás seguro de eliminar esta instalación?"
    );

    if (!confirmar) return;

    try {
      await eliminarInstalacionSQL(id);
      setInstalaciones(await obtenerInstalaciones());
      setClaveVisible(null);
    } catch (error) {
      setMensaje(error.message || "No fue posible eliminar la instalación.");
    }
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

                    <td>{instalacion.fecha_instalacion}</td>

                    <td>
                      <span className="estado-instalacion">
                        {instalacion.estado_instalacion}
                      </span>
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
                              <strong>Clave:</strong>{" "}
                              {claveVisible.clave}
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

                        <button
                          className="btn-eliminar-instalacion"
                          onClick={() => eliminarInstalacion(instalacion.id)}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="8" className="sin-instalaciones">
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
                {idEdicion !== null
                  ? "Editar instalación"
                  : "Nueva instalación"}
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

                <div>
                  <label>Nombre del software *</label>
                  <input
                    name="nombre"
                    value={formulario.nombre}
                    onChange={actualizarCampo}
                    placeholder="Nombre del programa"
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
                  />
                </div>

                <div>
                  <label>Versión</label>
                  <input
                    name="version"
                    value={formulario.version}
                    onChange={actualizarCampo}
                    placeholder="Versión del software"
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
                  />
                </div>

                <div>
                  <label>Clave de licencia (se guarda cifrada)</label>
                  <input
                    type="password"
                    name="clave_protegida"
                    value={formulario.clave_protegida}
                    onChange={actualizarCampo}
                    placeholder={
                      idEdicion !== null
                        ? "Vacío para conservar la clave actual"
                        : "Introduce la clave de licencia"
                    }
                    autoComplete="new-password"
                  />
                </div>

                <div>
                  <label>Estado de instalación *</label>
                  <select
                    name="estado_instalacion"
                    value={formulario.estado_instalacion}
                    onChange={actualizarCampo}
                    required
                  >
                    <option value="">Selecciona un estado</option>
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
                    disabled={idEdicion !== null}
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
                    disabled={idEdicion !== null}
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
                <button type="button" onClick={cerrarFormulario}>
                  Cancelar
                </button>

                <button type="submit">
                  {idEdicion !== null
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
