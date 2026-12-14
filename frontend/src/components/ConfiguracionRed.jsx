
import { useState } from "react";
import {
  registrarConfiguracionRed,
  actualizarConfiguracionRed,
  finalizarConfiguracionRed,
  obtenerConfiguracionesRed,
} from "../services/administracionService";
import "./ConfiguracionRed.css";

const ESTADO_VIGENTE = "Vigente";
const ESTADO_FINALIZADA = "Finalizada";

// Obtener el identificador real del activo.
const obtenerIdActivo = (equipo) =>
  equipo?.id_activo ?? equipo?.id;

function obtenerFechaInput(fecha) {
  if (!fecha) return "";

  if (typeof fecha === "string") {
    return fecha.slice(0, 10);
  }

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
}

function validarIP(ip) {
  if (!ip) return true;

  const ipv4 =
    /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

  if (ipv4.test(ip)) return true;

  if (ip.includes(":")) {
    try {
      return new URL(`http://[${ip}]/`).hostname !== "";
    } catch {
      return false;
    }
  }

  return false;
}

function ConfiguracionRed({
  equipos = [],
  configuraciones = [],
  setConfiguraciones,
}) {
  const formularioInicial = {
    id_activo: "",
    direccion_ip: "",
    direccion_mac: "",
    nombre_host: "",
    vlan: "",
    dominio: "",
    fecha_inicio: "",
  };

  const [idEdicion, setIdEdicion] = useState(null);
  const [datosFormulario, setDatosFormulario] = useState(formularioInicial);

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setDatosFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const limpiarFormulario = () => {
    setDatosFormulario(formularioInicial);
    setIdEdicion(null);
  };

  const guardarConfiguracion = async (e) => {
    e.preventDefault();

    const idActivo = Number(datosFormulario.id_activo);

    if (
      !datosFormulario.id_activo ||
      !Number.isInteger(idActivo) ||
      idActivo <= 0
    ) {
      alert("Selecciona un activo tecnológico válido.");
      return;
    }

    const activoExiste = equipos.some(
      (equipo) =>
        Number(obtenerIdActivo(equipo)) === idActivo
    );

    if (!activoExiste) {
      alert("El activo seleccionado no se encuentra disponible.");
      return;
    }

    if (!datosFormulario.fecha_inicio) {
      alert("La fecha de inicio es obligatoria.");
      return;
    }

    const ip = datosFormulario.direccion_ip.trim();

    if (ip && !validarIP(ip)) {
      alert("La dirección IP no tiene un formato IPv4 o IPv6 válido.");
      return;
    }

    const mac = datosFormulario.direccion_mac.trim();

    if (
      mac &&
      !/^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(mac)
    ) {
      alert("La dirección MAC no tiene un formato válido.");
      return;
    }

    try {
      const datos = {
        ...datosFormulario,
        id_activo: idActivo,
        direccion_ip: ip,
        direccion_mac: mac,
      };

      if (idEdicion !== null) {
        await actualizarConfiguracionRed(idEdicion, datos);
      } else {
        await registrarConfiguracionRed(datos);
      }

      setConfiguraciones(await obtenerConfiguracionesRed());
      limpiarFormulario();

      alert(
        idEdicion !== null
          ? "Configuración actualizada correctamente."
          : "Configuración registrada correctamente."
      );
    } catch (error) {
      alert(error.message || "No fue posible guardar la configuración.");
    }
  };

  const editarConfiguracion = (configuracion) => {
    if (
      configuracion.fecha_fin ||
      configuracion.estado_configuracion !== ESTADO_VIGENTE
    ) {
      alert("Las configuraciones finalizadas no se pueden editar.");
      return;
    }

    setDatosFormulario({
      id_activo: String(configuracion.id_activo),
      direccion_ip: configuracion.direccion_ip || "",
      direccion_mac: configuracion.direccion_mac || "",
      nombre_host: configuracion.nombre_host || "",
      vlan: configuracion.vlan || "",
      dominio: configuracion.dominio || "",
      fecha_inicio: obtenerFechaInput(configuracion.fecha_inicio),
    });

    setIdEdicion(configuracion.id);
  };

  const finalizarConfiguracion = async (configuracion) => {
    if (
      configuracion.fecha_fin ||
      configuracion.estado_configuracion !== ESTADO_VIGENTE
    ) {
      return;
    }

    const confirmar = window.confirm(
      "¿Deseas finalizar esta configuración de red?\n\n" +
        "Se registrará la fecha actual como fecha de fin y el registro " +
        "se conservará en el historial. Esta acción no se puede deshacer."
    );

    if (!confirmar) return;

    try {
      await finalizarConfiguracionRed(configuracion.id);

      setConfiguraciones(await obtenerConfiguracionesRed());

      if (idEdicion === configuracion.id) {
        limpiarFormulario();
      }

      alert("Configuración finalizada correctamente.");
    } catch (error) {
      alert(error.message || "No fue posible finalizar la configuración.");
    }
  };

  return (
    <div className="configuracion-red">
      <div className="configuracion-red__encabezado">
        <div>
          <h1>Configuración de red</h1>
          <p>
            Administración e historial de configuraciones de red de los
            activos tecnológicos.
          </p>
        </div>
      </div>

      <form
        className="configuracion-red__formulario"
        onSubmit={guardarConfiguracion}
      >
        <h2>
          {idEdicion !== null
            ? "Editar configuración vigente"
            : "Registrar configuración"}
        </h2>

        <div className="configuracion-red__grid">
          <div className="configuracion-red__campo">
            <label htmlFor="id_activo">Activo tecnológico *</label>
            <select
              id="id_activo"
              name="id_activo"
              value={datosFormulario.id_activo}
              onChange={manejarCambio}
              required
            >
              <option value="">Selecciona un activo</option>

              {equipos.map((equipo) => {
                const idActivo = obtenerIdActivo(equipo);

                if (idActivo === undefined || idActivo === null) {
                  return null;
                }

                return (
                  <option key={idActivo} value={idActivo}>
                    {equipo.numero_inventario} - {equipo.marca || ""}{" "}
                    {equipo.modelo || ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="direccion_ip">Dirección IP</label>
            <input
              id="direccion_ip"
              type="text"
              name="direccion_ip"
              value={datosFormulario.direccion_ip}
              onChange={manejarCambio}
              maxLength={45}
              placeholder="Ej. 192.168.1.10 o IPv6"
            />
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="direccion_mac">Dirección MAC</label>
            <input
              id="direccion_mac"
              type="text"
              name="direccion_mac"
              value={datosFormulario.direccion_mac}
              onChange={manejarCambio}
              maxLength={17}
              placeholder="Ej. 00:1A:2B:3C:4D:5E"
            />
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="nombre_host">Nombre de host</label>
            <input
              id="nombre_host"
              type="text"
              name="nombre_host"
              value={datosFormulario.nombre_host}
              onChange={manejarCambio}
              maxLength={100}
              placeholder="Nombre del equipo en la red"
            />
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="vlan">VLAN</label>
            <input
              id="vlan"
              type="text"
              name="vlan"
              value={datosFormulario.vlan}
              onChange={manejarCambio}
              maxLength={50}
              placeholder="Identificador VLAN"
            />
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="dominio">Dominio</label>
            <input
              id="dominio"
              type="text"
              name="dominio"
              value={datosFormulario.dominio}
              onChange={manejarCambio}
              maxLength={150}
              placeholder="Dominio de red"
            />
          </div>

          <div className="configuracion-red__campo">
            <label htmlFor="fecha_inicio">Fecha de inicio *</label>
            <input
              id="fecha_inicio"
              type="date"
              name="fecha_inicio"
              value={datosFormulario.fecha_inicio}
              onChange={manejarCambio}
              required
            />
          </div>
        </div>

        <div className="configuracion-red__nota">
          Las nuevas configuraciones se registran automáticamente como
          <strong> Vigentes</strong>. La fecha de fin se establece al
          finalizar una configuración.
        </div>

        <div className="configuracion-red__acciones">
          <button type="button" onClick={limpiarFormulario}>
            {idEdicion !== null ? "Cancelar edición" : "Limpiar"}
          </button>

          <button type="submit">
            {idEdicion !== null
              ? "Actualizar configuración"
              : "Guardar configuración"}
          </button>
        </div>
      </form>

      <div className="configuracion-red__listado">
        <div className="configuracion-red__listado-encabezado">
          <h2>Historial de configuraciones</h2>
          <span>{configuraciones.length} registros</span>
        </div>

        {configuraciones.length === 0 ? (
          <p className="configuracion-red__vacio">
            No hay configuraciones de red registradas.
          </p>
        ) : (
          <div className="configuracion-red__tabla-contenedor">
            <table className="configuracion-red__tabla">
              <thead>
                <tr>
                  <th>Activo</th>
                  <th>Dirección IP</th>
                  <th>Dirección MAC</th>
                  <th>Host</th>
                  <th>VLAN</th>
                  <th>Dominio</th>
                  <th>Fecha inicio</th>
                  <th>Fecha fin</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {configuraciones.map((configuracion) => {
                  const activo = equipos.find(
                    (equipo) =>
                      String(obtenerIdActivo(equipo)) ===
                      String(configuracion.id_activo)
                  );

                  const vigente =
                    !configuracion.fecha_fin &&
                    configuracion.estado_configuracion === ESTADO_VIGENTE;

                  return (
                    <tr key={configuracion.id}>
                      <td>
                        {activo
                          ? `${activo.numero_inventario} - ${activo.marca || ""} ${activo.modelo || ""}`
                          : "Activo no disponible"}
                      </td>

                      <td>{configuracion.direccion_ip || "—"}</td>
                      <td>{configuracion.direccion_mac || "—"}</td>
                      <td>{configuracion.nombre_host || "—"}</td>
                      <td>{configuracion.vlan || "—"}</td>
                      <td>{configuracion.dominio || "—"}</td>

                      <td>
                        {obtenerFechaInput(configuracion.fecha_inicio) || "—"}
                      </td>

                      <td>
                        {obtenerFechaInput(configuracion.fecha_fin) || "—"}
                      </td>

                      <td>
                        <span
                          className={`configuracion-red__estado ${
                            vigente
                              ? "configuracion-red__estado--vigente"
                              : "configuracion-red__estado--finalizada"
                          }`}
                        >
                          {configuracion.estado_configuracion || "Sin estado"}
                        </span>
                      </td>

                      <td>
                        <div className="configuracion-red__acciones-tabla">
                          {vigente ? (
                            <>
                              <button
                                type="button"
                                className="configuracion-red__boton-editar"
                                onClick={() =>
                                  editarConfiguracion(configuracion)
                                }
                              >
                                Editar
                              </button>

                              <button
                                type="button"
                                className="configuracion-red__boton-finalizar"
                                onClick={() =>
                                  finalizarConfiguracion(configuracion)
                                }
                              >
                                Finalizar
                              </button>
                            </>
                          ) : (
                            <span className="configuracion-red__sin-acciones">
                              Histórico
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
    </div>
  );
}

export default ConfiguracionRed;
