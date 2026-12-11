
import { useMemo, useState } from "react";
import {
  registrarLicenciaSoftware,
  obtenerLicenciasSoftware,
  obtenerClaveLicencia,
  actualizarLicenciaSoftware,
  darDeBajaLicenciaSoftware,
  obtenerMovimientosLicencia,
} from "../services/administracionService";
import "./AsignacionesSoft.css";

const formularioInicial = {
  nombre_software: "",
  fabricante: "",
  version: "",
  tipo_licencia: "",
  clave_protegida: "",
  id_proveedor: "",
  numero_factura: "",
  fecha_compra: "",
  fecha_vencimiento: "",
  observaciones: "",
};

function obtenerIdActivo(registro) {
  return registro.id_activo ?? registro.idActivo ?? registro.activo_id;
}

function obtenerIdEquipo(equipo) {
  return equipo.id_activo ?? equipo.id ?? equipo.idActivo;
}

function obtenerTexto(valor) {
  return valor === null || valor === undefined ? "" : String(valor);
}

function obtenerFecha(fecha) {
  if (!fecha) return null;

  if (typeof fecha === "string") {
    const coincidencia = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (coincidencia) {
      const [, anio, mes, dia] = coincidencia;

      const resultado = new Date(
        Number(anio),
        Number(mes) - 1,
        Number(dia)
      );

      return Number.isNaN(resultado.getTime()) ? null : resultado;
    }
  }

  const resultado = new Date(fecha);

  return Number.isNaN(resultado.getTime()) ? null : resultado;
}

function obtenerFechaInput(fecha) {
  if (!fecha) return "";

  if (typeof fecha === "string") {
    const coincidencia = fecha.match(/^(\d{4}-\d{2}-\d{2})/);
    if (coincidencia) return coincidencia[1];
  }

  const valor = new Date(fecha);

  if (Number.isNaN(valor.getTime())) return "";

  return [
    valor.getUTCFullYear(),
    String(valor.getUTCMonth() + 1).padStart(2, "0"),
    String(valor.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function obtenerNombreEquipo(equipo) {
  if (!equipo) return "Equipo no identificado";

  const inventario =
    equipo.numero_inventario ??
    equipo.numeroInventario ??
    equipo.codigo_inventario;

  const marca = equipo.marca ?? "";
  const modelo = equipo.modelo ?? "";
  const descripcion = `${marca} ${modelo}`.trim();

  if (inventario && descripcion) return `${inventario} — ${descripcion}`;
  if (inventario) return String(inventario);
  if (descripcion) return descripcion;

  return "Equipo registrado";
}

function formatoFecha(fecha) {
  if (!fecha) return "—";

  const valor = new Date(fecha);

  if (Number.isNaN(valor.getTime())) return "—";

  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(valor);
}

function AsignacionesSoft({
  equipos = [],
  instalaciones = [],
  licencias = [],
  proveedores = [],
  setLicencias,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [licenciaEditando, setLicenciaEditando] = useState(null);

  const [guardando, setGuardando] = useState(false);
  const [mensajeFormulario, setMensajeFormulario] = useState("");
  const [errorFormulario, setErrorFormulario] = useState(false);

  const [formulario, setFormulario] = useState(formularioInicial);

  const [claveVisibleId, setClaveVisibleId] = useState(null);
  const [claveVisible, setClaveVisible] = useState("");
  const [consultandoClave, setConsultandoClave] = useState(false);

  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [licenciaHistorial, setLicenciaHistorial] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [consultandoHistorial, setConsultandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");

  const [procesandoBaja, setProcesandoBaja] = useState(null);
  const [mensajeAccion, setMensajeAccion] = useState("");
  const [errorAccion, setErrorAccion] = useState(false);

  const actualizarInventario = async () => {
    const actualizadas = await obtenerLicenciasSoftware();
    setLicencias(actualizadas);
    return actualizadas;
  };

  const abrirRegistro = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setLicenciaEditando(null);
    setMensajeFormulario("");
    setErrorFormulario(false);
    setMostrarFormulario(true);
  };

  const abrirEdicion = (licencia) => {
    setFormulario({
      nombre_software: licencia.nombre_software || "",
      fabricante: licencia.fabricante || "",
      version: licencia.version || "",
      tipo_licencia: licencia.tipo_licencia || "",
      clave_protegida: "",
      id_proveedor: String(licencia.id_proveedor || ""),
      numero_factura: licencia.numero_factura || "",
      fecha_compra: obtenerFechaInput(licencia.fecha_compra),
      fecha_vencimiento: obtenerFechaInput(licencia.fecha_vencimiento),
      observaciones: licencia.observaciones || "",
    });

    setLicenciaEditando(licencia);
    setModoEdicion(true);
    setMensajeFormulario("");
    setErrorFormulario(false);
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    if (guardando) return;

    setMostrarFormulario(false);
    setFormulario(formularioInicial);
    setLicenciaEditando(null);
    setModoEdicion(false);
    setMensajeFormulario("");
    setErrorFormulario(false);
  };

  const guardarLicencia = async (e) => {
    e.preventDefault();
    setMensajeFormulario("");
    setErrorFormulario(false);

    if (
      !formulario.nombre_software.trim() ||
      (!modoEdicion && !formulario.clave_protegida.trim()) ||
      !formulario.id_proveedor ||
      !formulario.numero_factura.trim() ||
      !formulario.fecha_compra
    ) {
      setErrorFormulario(true);
      setMensajeFormulario("Completa todos los campos obligatorios.");
      return;
    }

    if (
      formulario.fecha_vencimiento &&
      formulario.fecha_vencimiento < formulario.fecha_compra
    ) {
      setErrorFormulario(true);
      setMensajeFormulario(
        "La fecha de vencimiento no puede ser anterior a la fecha de compra."
      );
      return;
    }

    try {
      setGuardando(true);

      const datos = {
        ...formulario,
        nombre_software: formulario.nombre_software.trim(),
        fabricante: formulario.fabricante.trim(),
        version: formulario.version.trim(),
        tipo_licencia: formulario.tipo_licencia.trim(),
        id_proveedor: Number(formulario.id_proveedor),
        numero_factura: formulario.numero_factura.trim(),
        fecha_vencimiento: formulario.fecha_vencimiento || null,
        observaciones: formulario.observaciones.trim(),
      };

      if (modoEdicion) {
        await actualizarLicenciaSoftware(
          licenciaEditando.id_licencia,
          datos
        );
      } else {
        datos.clave_protegida = formulario.clave_protegida.trim();
        await registrarLicenciaSoftware(datos);
      }

      await actualizarInventario();

      setFormulario(formularioInicial);
      setMostrarFormulario(false);
      setLicenciaEditando(null);
      setModoEdicion(false);

      setMensajeAccion(
        modoEdicion
          ? "Licencia actualizada correctamente."
          : "Licencia registrada correctamente."
      );
      setErrorAccion(false);
    } catch (error) {
      setErrorFormulario(true);
      setMensajeFormulario(
        error.message ||
          (modoEdicion
            ? "No se pudo actualizar la licencia."
            : "No se pudo registrar la licencia.")
      );
    } finally {
      setGuardando(false);
    }
  };

  const consultarClave = async (licencia) => {
    if (claveVisibleId === licencia.id_licencia) {
      setClaveVisibleId(null);
      setClaveVisible("");
      return;
    }

    try {
      setConsultandoClave(true);
      setClaveVisibleId(null);
      setClaveVisible("");

      const respuesta = await obtenerClaveLicencia(
        licencia.id_licencia
      );

      if (!respuesta?.clave) {
        throw new Error("El servidor no devolvió una clave de licencia.");
      }

      setClaveVisible(respuesta.clave);
      setClaveVisibleId(licencia.id_licencia);
    } catch (error) {
      setMensajeAccion(
        error.message || "No se pudo consultar la clave."
      );
      setErrorAccion(true);
    } finally {
      setConsultandoClave(false);
    }
  };

const abrirHistorial = async (licencia) => {
  setLicenciaHistorial(licencia);
  setMovimientos([]);
  setErrorHistorial("");
  setMostrarHistorial(true);
  setConsultandoHistorial(true);

  try {
    const resultado = await obtenerMovimientosLicencia(
      licencia.id_licencia
    );

    if (Array.isArray(resultado)) {
      setMovimientos(resultado);
    } else if (Array.isArray(resultado?.movimientos)) {
      setMovimientos(resultado.movimientos);
    } else {
      setMovimientos([]);
    }
  } catch (error) {
    console.error("Error al consultar historial de licencia:", error);

    setErrorHistorial(
      error.message || "No se pudo consultar el historial de la licencia."
    );
  } finally {
    setConsultandoHistorial(false);
  }
};
  const darDeBaja = async (licencia) => {
    const confirmado = window.confirm(
      `¿Deseas dar de baja la licencia "${licencia.nombre_software}"?\n\n` +
        "El registro y su historial se conservarán, pero ya no podrá utilizarse para nuevas asignaciones."
    );

    if (!confirmado) return;

    try {
      setProcesandoBaja(licencia.id_licencia);
      setMensajeAccion("");
      setErrorAccion(false);

      await darDeBajaLicenciaSoftware(licencia.id_licencia);
      await actualizarInventario();

      if (claveVisibleId === licencia.id_licencia) {
        setClaveVisibleId(null);
        setClaveVisible("");
      }

      setMensajeAccion("La licencia se dio de baja correctamente.");
      setErrorAccion(false);
    } catch (error) {
      setMensajeAccion(
        error.message || "No se pudo dar de baja la licencia."
      );
      setErrorAccion(true);
    } finally {
      setProcesandoBaja(null);
    }
  };

  const fechaActual = new Date();
  fechaActual.setHours(0, 0, 0, 0);
  const hoyTimestamp = fechaActual.getTime();

  const datos = useMemo(() => {
    const hoy = new Date(hoyTimestamp);

    return instalaciones.map((registro) => {
      const idActivo = obtenerIdActivo(registro);

      const equipo = equipos.find(
        (item) =>
          String(obtenerIdEquipo(item)) === String(idActivo)
      );

      const fechaVencimiento = obtenerFecha(registro.fecha_vencimiento);
      const estado = obtenerTexto(registro.estado_instalacion).trim();
      const retirada = estado.toLowerCase() === "retirada";

      let situacionLicencia = "Sin vencimiento registrado";

      if (retirada) {
        situacionLicencia = "Retirada";
      } else if (fechaVencimiento) {
        const fechaComparacion = new Date(fechaVencimiento);
        fechaComparacion.setHours(0, 0, 0, 0);

        if (fechaComparacion < hoy) {
          situacionLicencia = "Vencida";
        } else {
          const diasRestantes = Math.ceil(
            (fechaComparacion.getTime() - hoy.getTime()) /
              (1000 * 60 * 60 * 24)
          );

          if (diasRestantes <= 30) {
            situacionLicencia = "Próxima a vencer";
          } else {
            situacionLicencia = "Vigente";
          }
        }
      }

      const claveRegistrada = Boolean(registro.clave_registrada);

      return {
        ...registro,
        equipoTexto: obtenerNombreEquipo(equipo),
        estadoTexto: estado || "Sin estado",
        situacionLicencia,
        claveRegistrada,
      };
    });
  }, [instalaciones, equipos, hoyTimestamp]);

  const resumenLicencias = useMemo(() => {
    const total = licencias.length;

    return {
      total,
      disponibles: licencias.filter(
        (item) =>
          String(item.estado_licencia || "").trim().toLowerCase() ===
          "disponible"
      ).length,
      asignadas: licencias.filter(
        (item) =>
          String(item.estado_licencia || "").trim().toLowerCase() ===
          "asignada"
      ).length,
      vencidas: licencias.filter(
        (item) =>
          String(item.estado_licencia || "").trim().toLowerCase() ===
          "vencida"
      ).length,
      bajas: licencias.filter(
        (item) =>
          String(item.estado_licencia || "").trim().toLowerCase() ===
          "baja"
      ).length,
    };
  }, [licencias]);

  const resumen = useMemo(
    () => ({
      total: datos.length,
      activas: datos.filter(
        (item) => item.estadoTexto.toLowerCase() === "activa"
      ).length,
      retiradas: datos.filter(
        (item) => item.estadoTexto.toLowerCase() === "retirada"
      ).length,
      vencidas: datos.filter(
        (item) => item.situacionLicencia === "Vencida"
      ).length,
      proximas: datos.filter(
        (item) => item.situacionLicencia === "Próxima a vencer"
      ).length,
    }),
    [datos]
  );

  const registrosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return datos.filter((item) => {
      const coincideBusqueda = [
        item.nombre,
        item.fabricante,
        item.version,
        item.tipo_licencia,
        item.equipoTexto,
      ].some((valor) =>
        obtenerTexto(valor).toLowerCase().includes(termino)
      );

      const coincideEstado =
        filtroEstado === "Todos" ||
        item.estadoTexto.toLowerCase() === filtroEstado.toLowerCase();

      return coincideBusqueda && coincideEstado;
    });
  }, [datos, busqueda, filtroEstado]);

  const claseEstado = (estado) => {
    const valor = estado.toLowerCase();

    if (valor === "activa") return "software-estado-activa";
    if (valor === "retirada") return "software-estado-retirada";
    return "software-estado-otro";
  };

  return (
    <section className="software-page">
      <header className="software-encabezado">
        <div>
          <h2>Software y licencias</h2>
          <p>
            Consulta y seguimiento del software instalado en los equipos
            tecnológicos de Zermat Internacional.
          </p>
        </div>
      </header>

      {mensajeAccion && (
        <p
          className={
            errorAccion
              ? "software-formulario-error"
              : "software-formulario-exito"
          }
        >
          {mensajeAccion}
          <button
            type="button"
            onClick={() => setMensajeAccion("")}
            aria-label="Cerrar mensaje"
          >
            ×
          </button>
        </p>
      )}

      <div className="software-panel">
        <div className="software-panel-encabezado">
          <div>
            <h3>Inventario de licencias</h3>
            <p>
              Licencias adquiridas, disponibles para asignación o vinculadas
              a instalaciones de software.
            </p>
          </div>

          <button
            type="button"
            className="btn-registrar-licencia"
            onClick={abrirRegistro}
          >
            + Registrar licencia
          </button>
        </div>

        {mostrarFormulario && (
          <div className="software-formulario-fondo">
            <div className="software-formulario-modal">
              <div className="software-formulario-encabezado">
                <h3>
                  {modoEdicion ? "Editar licencia" : "Registrar nueva licencia"}
                </h3>

                <button
                  type="button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                >
                  Cerrar
                </button>
              </div>

              <form onSubmit={guardarLicencia}>
                <div className="software-formulario-grid">
                  <label>
                    Nombre del software *
                    <input
                      type="text"
                      maxLength="300"
                      required
                      value={formulario.nombre_software}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          nombre_software: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Fabricante
                    <input
                      type="text"
                      maxLength="200"
                      value={formulario.fabricante}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          fabricante: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Versión
                    <input
                      type="text"
                      maxLength="100"
                      value={formulario.version}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          version: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Tipo de licencia
                    <input
                      type="text"
                      maxLength="100"
                      value={formulario.tipo_licencia}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          tipo_licencia: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    {modoEdicion
                      ? "Nueva clave (opcional)"
                      : "Clave de licencia *"}
                    <input
                      type="password"
                      maxLength="900"
                      required={!modoEdicion}
                      value={formulario.clave_protegida}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          clave_protegida: e.target.value,
                        })
                      }
                      placeholder={
                        modoEdicion
                          ? "Vacío para conservar la clave actual"
                          : ""
                      }
                    />
                    {modoEdicion && (
                      <small>
                        Si no escribes una clave nueva, se conservará la actual.
                      </small>
                    )}
                  </label>

                  <label>
                    Proveedor *
                    <select
                      required
                      value={formulario.id_proveedor}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          id_proveedor: e.target.value,
                        })
                      }
                    >
                      <option value="">Selecciona un proveedor</option>

                      {proveedores
                        .filter(
                          (proveedor) =>
                            String(proveedor.estado_proveedor || "")
                              .trim()
                              .toLowerCase() === "activo" ||
                            String(proveedor.id_proveedor) ===
                              String(formulario.id_proveedor)
                        )
                        .map((proveedor) => (
                          <option
                            key={proveedor.id_proveedor}
                            value={proveedor.id_proveedor}
                          >
                            {proveedor.razon_social}
                          </option>
                        ))}
                    </select>
                  </label>

                  <label>
                    Número de factura *
                    <input
                      type="text"
                      maxLength="100"
                      required
                      value={formulario.numero_factura}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          numero_factura: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Fecha de compra *
                    <input
                      type="date"
                      required
                      value={formulario.fecha_compra}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          fecha_compra: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Fecha de vencimiento
                    <input
                      type="date"
                      value={formulario.fecha_vencimiento}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          fecha_vencimiento: e.target.value,
                        })
                      }
                    />
                  </label>

                  <label>
                    Observaciones
                    <textarea
                      maxLength="1000"
                      value={formulario.observaciones}
                      onChange={(e) =>
                        setFormulario({
                          ...formulario,
                          observaciones: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                {mensajeFormulario && (
                  <p
                    className={
                      errorFormulario
                        ? "software-formulario-error"
                        : "software-formulario-exito"
                    }
                  >
                    {mensajeFormulario}
                  </p>
                )}

                <div className="software-formulario-acciones">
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
                      : modoEdicion
                        ? "Guardar cambios"
                        : "Guardar licencia"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="software-resumen">
          <article className="software-indicador">
            <span>Total de licencias</span>
            <strong>{resumenLicencias.total}</strong>
            <small>Registradas en el inventario</small>
          </article>

          <article className="software-indicador">
            <span>Disponibles</span>
            <strong>{resumenLicencias.disponibles}</strong>
            <small>Sin equipo asignado</small>
          </article>

          <article className="software-indicador">
            <span>Asignadas</span>
            <strong>{resumenLicencias.asignadas}</strong>
            <small>Vinculadas a instalaciones</small>
          </article>

          <article className="software-indicador">
            <span>Vencidas</span>
            <strong>{resumenLicencias.vencidas}</strong>
            <small>Con estado Vencida</small>
          </article>

          <article className="software-indicador">
            <span>De baja</span>
            <strong>{resumenLicencias.bajas}</strong>
            <small>Retiradas del inventario</small>
          </article>
        </div>

        <div className="software-tabla-contenedor">
          <table className="software-tabla">
            <thead>
              <tr>
                <th>Software</th>
                <th>Fabricante</th>
                <th>Versión</th>
                <th>Tipo de licencia</th>
                <th>Proveedor</th>
                <th>Factura</th>
                <th>Fecha de compra</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Clave</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {licencias.length > 0 ? (
                licencias.map((licencia) => {
                  const estado = String(
                    licencia.estado_licencia || ""
                  ).toLowerCase();

                  const esBaja = estado === "baja";
                  const esAsignada = estado === "asignada";
                  const claveAbierta =
                    claveVisibleId === licencia.id_licencia;

                  return (
                    <tr key={licencia.id_licencia}>
                      <td>
                        <strong>{licencia.nombre_software}</strong>
                      </td>
                      <td>{licencia.fabricante || "—"}</td>
                      <td>{licencia.version || "—"}</td>
                      <td>{licencia.tipo_licencia || "—"}</td>
                      <td>{licencia.razon_social || "—"}</td>
                      <td>{licencia.numero_factura}</td>
                      <td>{formatoFecha(licencia.fecha_compra)}</td>
                      <td>{formatoFecha(licencia.fecha_vencimiento)}</td>
                      <td>
                        <span
                          className={`software-estado software-licencia-${estado || "otro"}`}
                        >
                          {licencia.estado_licencia || "Sin estado"}
                        </span>
                      </td>
                      <td>
                        {claveAbierta ? (
                          <div className="software-clave-visible">
                            <code>{claveVisible}</code>
                            <button
                              type="button"
                              onClick={() => {
                                setClaveVisibleId(null);
                                setClaveVisible("");
                              }}
                            >
                              Ocultar
                            </button>
                          </div>
                        ) : (
                          <span
                            className={
                              licencia.clave_registrada
                                ? "software-clave-si"
                                : "software-clave-no"
                            }
                          >
                            {licencia.clave_registrada
                              ? "Registrada"
                              : "No registrada"}
                          </span>
                        )}

                        {licencia.clave_registrada && !claveAbierta && (
                          <button
                            type="button"
                            disabled={consultandoClave}
                            onClick={() => consultarClave(licencia)}
                          >
                            {consultandoClave ? "Consultando..." : "Ver clave"}
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="software-acciones-licencia">
                          {!esBaja && (
                            <button
                              type="button"
                              onClick={() => abrirEdicion(licencia)}
                            >
                              Editar
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => abrirHistorial(licencia)}
                          >
                            Historial
                          </button>

                          {!esBaja && !esAsignada && (
                            <button
                              type="button"
                              disabled={
                                procesandoBaja === licencia.id_licencia
                              }
                              onClick={() => darDeBaja(licencia)}
                            >
                              {procesandoBaja === licencia.id_licencia
                                ? "Procesando..."
                                : "Dar de baja"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="11" className="software-vacio">
                    Todavía no hay licencias registradas en el inventario.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="software-pie-tabla">
          Mostrando {licencias.length} licencias registradas
        </div>
      </div>

      {mostrarHistorial && (
        <div className="software-formulario-fondo">
          <div className="software-formulario-modal">
            <div className="software-formulario-encabezado">
              <div>
                <h3>Historial de movimientos</h3>
                <p>
                  {licenciaHistorial?.nombre_software || "Licencia"} —{" "}
                  Factura: {licenciaHistorial?.numero_factura || "—"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMostrarHistorial(false);
                  setLicenciaHistorial(null);
                  setMovimientos([]);
                  setErrorHistorial("");
                }}
              >
                Cerrar
              </button>
            </div>

         {consultandoHistorial ? (
  <p>Consultando historial...</p>
) : errorHistorial ? (
  <p className="software-formulario-error">
    {errorHistorial}
  </p>
) : movimientos.length > 0 ? (
  <div className="software-tabla-contenedor">
    <table className="software-tabla">
      <thead>
        <tr>
          <th>Fecha</th>
          <th>Movimiento</th>
          <th>Estado anterior</th>
          <th>Estado nuevo</th>
          <th>Usuario</th>
          <th>Instalación</th>
          <th>Observaciones</th>
        </tr>
      </thead>

      <tbody>
        {movimientos.map((movimiento) => (
          <tr key={movimiento.id_movimiento}>
            <td>{formatoFecha(movimiento.fecha_hora)}</td>
            <td>{movimiento.tipo_movimiento || "—"}</td>
            <td>{movimiento.estado_anterior || "—"}</td>
            <td>{movimiento.estado_nuevo || "—"}</td>
            <td>{movimiento.id_usuario ?? "—"}</td>
            <td>{movimiento.id_instalacion ?? "—"}</td>
            <td>{movimiento.observaciones || "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
) : (
  <p className="software-vacio">
    Esta licencia todavía no tiene movimientos registrados.
  </p>
)}

            <div className="software-formulario-acciones">
              <button
                type="button"
                onClick={() => {
                  setMostrarHistorial(false);
                  setLicenciaHistorial(null);
                  setMovimientos([]);
                  setErrorHistorial("");
                }}
              >
                Cerrar historial
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="software-resumen">
        <article className="software-indicador">
          <span>Total de registros</span>
          <strong>{resumen.total}</strong>
          <small>Software registrado</small>
        </article>

        <article className="software-indicador">
          <span>Instalaciones activas</span>
          <strong>{resumen.activas}</strong>
          <small>Con estado Activa</small>
        </article>

        <article className="software-indicador">
          <span>Licencias vencidas</span>
          <strong>{resumen.vencidas}</strong>
          <small>Según fecha de vencimiento</small>
        </article>

        <article className="software-indicador">
          <span>Próximas a vencer</span>
          <strong>{resumen.proximas}</strong>
          <small>Dentro de los próximos 30 días</small>
        </article>

        <article className="software-indicador">
          <span>Instalaciones retiradas</span>
          <strong>{resumen.retiradas}</strong>
          <small>Con estado Retirada</small>
        </article>
      </div>

      <div className="software-panel">
        <div className="software-panel-encabezado">
          <div>
            <h3>Registros de software</h3>
            <p>
              Información obtenida de las instalaciones registradas en el
              sistema.
            </p>
          </div>
        </div>

        <div className="software-filtros">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar software, fabricante, versión o equipo..."
            aria-label="Buscar registros de software"
          />

          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            aria-label="Filtrar por estado"
          >
            <option value="Todos">Todos los estados</option>
            <option value="Activa">Activa</option>
            <option value="Retirada">Retirada</option>
          </select>
        </div>

        <div className="software-tabla-contenedor">
          <table className="software-tabla">
            <thead>
              <tr>
                <th>Software</th>
                <th>Equipo asociado</th>
                <th>Fabricante</th>
                <th>Versión</th>
                <th>Tipo de licencia</th>
                <th>Instalación</th>
                <th>Vencimiento</th>
                <th>Situación</th>
                <th>Estado</th>
                <th>Clave</th>
              </tr>
            </thead>

            <tbody>
              {registrosFiltrados.length > 0 ? (
                registrosFiltrados.map((registro, index) => (
                  <tr
                    key={
                      registro.id_instalacion ??
                      registro.id ??
                      `${registro.nombre}-${index}`
                    }
                  >
                    <td>
                      <strong>{registro.nombre || "Sin nombre"}</strong>
                    </td>
                    <td>{registro.equipoTexto}</td>
                    <td>{registro.fabricante || "—"}</td>
                    <td>{registro.version || "—"}</td>
                    <td>{registro.tipo_licencia || "—"}</td>
                    <td>{formatoFecha(registro.fecha_instalacion)}</td>
                    <td>{formatoFecha(registro.fecha_vencimiento)}</td>
                    <td>
                      <span
                        className={`software-situacion software-situacion-${registro.situacionLicencia
                          .toLowerCase()
                          .replaceAll(" ", "-")}`}
                      >
                        {registro.situacionLicencia}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`software-estado ${claseEstado(registro.estadoTexto)}`}
                      >
                        {registro.estadoTexto}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          registro.claveRegistrada
                            ? "software-clave-si"
                            : "software-clave-no"
                        }
                      >
                        {registro.claveRegistrada
                          ? "Registrada"
                          : "No registrada"}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="software-vacio">
                    {datos.length === 0
                      ? "Todavía no hay instalaciones de software registradas."
                      : "No se encontraron registros con los filtros seleccionados."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="software-pie-tabla">
          Mostrando {registrosFiltrados.length} de {datos.length} registros
        </div>
      </div>

      <p className="software-nota-seguridad">
        Las claves se mantienen cifradas en la base de datos. Su visualización
        requiere autorización y queda registrada en auditoría.
      </p>
    </section>
  );
}

export default AsignacionesSoft;
