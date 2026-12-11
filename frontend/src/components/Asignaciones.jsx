
import { useMemo, useState } from "react";
import {
  registrarLicenciaSoftware,
  obtenerLicenciasSoftware,
} from "../services/administracionService";
import "./AsignacionesSoft.css";

// Obtener identificadores de activos.
function obtenerIdActivo(registro) {
  return registro.id_activo ?? registro.idActivo ?? registro.activo_id;
}

function obtenerIdEquipo(equipo) {
  return equipo.id_activo ?? equipo.id ?? equipo.idActivo;
}

// Convertir valores a texto.
function obtenerTexto(valor) {
  return valor === null || valor === undefined ? "" : String(valor);
}

// Obtener fechas válidas.
function obtenerFecha(fecha) {
  if (!fecha) return null;

  // Las fechas YYYY-MM-DD se interpretan como fechas locales.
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

// Fecha local para los campos date.
function obtenerFechaLocal() {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
}

// Nombre del equipo asociado.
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

function AsignacionesSoft({
  equipos = [],
  instalaciones = [],
  licencias = [],
  proveedores = [],
  setLicencias,
}) {
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  // Estado del formulario de registro.
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mensajeFormulario, setMensajeFormulario] = useState("");

  const formularioInicial = {
    nombre_software: "",
    fabricante: "",
    version: "",
    tipo_licencia: "",
    clave_protegida: "",
    id_proveedor: "",
    numero_factura: "",
    fecha_compra: obtenerFechaLocal(),
    fecha_vencimiento: "",
    observaciones: "",
  };

  const [formulario, setFormulario] = useState(formularioInicial);

  // Solo mostrar proveedores activos.
const proveedoresActivos = proveedores.filter(
  (proveedor) =>
    String(proveedor.estado_proveedor || "").trim().toLowerCase() ===
    "activo"
);

  // Actualizar campos del formulario.
  const actualizarCampo = (e) => {
    const { name, value } = e.target;

    setFormulario((actual) => ({
      ...actual,
      [name]: value,
    }));
  };

  // Abrir formulario.
  const abrirFormulario = () => {
    setFormulario({
      ...formularioInicial,
      fecha_compra: obtenerFechaLocal(),
    });
    setMensajeFormulario("");
    setMostrarFormulario(true);
  };

  // Cerrar formulario.
  const cerrarFormulario = () => {
    if (guardando) return;

    setMostrarFormulario(false);
    setFormulario({
      ...formularioInicial,
      fecha_compra: obtenerFechaLocal(),
    });
    setMensajeFormulario("");
  };

  // Registrar licencia en SQL Server.
  const guardarLicencia = async (e) => {
    e.preventDefault();

    if (guardando) return;

    if (
      !formulario.nombre_software.trim() ||
      !formulario.clave_protegida.trim() ||
      !formulario.id_proveedor ||
      !formulario.numero_factura.trim() ||
      !formulario.fecha_compra
    ) {
      setMensajeFormulario(
        "Completa todos los campos obligatorios."
      );
      return;
    }

    const proveedorSeleccionado = proveedoresActivos.find(
      (proveedor) =>
        String(proveedor.id_proveedor) ===
        String(formulario.id_proveedor)
    );

    if (!proveedorSeleccionado) {
      setMensajeFormulario(
        "Selecciona un proveedor que se encuentre activo."
      );
      return;
    }

    if (
      formulario.fecha_vencimiento &&
      formulario.fecha_vencimiento < formulario.fecha_compra
    ) {
      setMensajeFormulario(
        "La fecha de vencimiento no puede ser anterior a la fecha de compra."
      );
      return;
    }

    const datosLicencia = {
      nombre_software: formulario.nombre_software.trim(),
      fabricante: formulario.fabricante.trim(),
      version: formulario.version.trim(),
      tipo_licencia: formulario.tipo_licencia.trim(),
      clave_protegida: formulario.clave_protegida.trim(),
      id_proveedor: Number(formulario.id_proveedor),
      numero_factura: formulario.numero_factura.trim(),
      fecha_compra: formulario.fecha_compra,
      fecha_vencimiento: formulario.fecha_vencimiento || null,
      observaciones: formulario.observaciones.trim(),
    };

    try {
      setGuardando(true);
      setMensajeFormulario("Registrando licencia...");

      await registrarLicenciaSoftware(datosLicencia);

      // Consultar nuevamente las licencias desde SQL Server.
      const licenciasActualizadas = await obtenerLicenciasSoftware();

      if (typeof setLicencias === "function") {
        setLicencias(licenciasActualizadas);
      }

      setFormulario({
        ...formularioInicial,
        fecha_compra: obtenerFechaLocal(),
      });

      setMostrarFormulario(false);
      setMensajeFormulario("");
    } catch (error) {
      console.error("Error al registrar la licencia:", error);

      setMensajeFormulario(
        error.message || "No fue posible registrar la licencia."
      );
    } finally {
      setGuardando(false);
    }
  };

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  // Preparar información de instalaciones.
  const datos = useMemo(() => {
    return instalaciones.map((registro) => {
      const idActivo = obtenerIdActivo(registro);

      const equipo = equipos.find(
        (item) =>
          String(obtenerIdEquipo(item)) === String(idActivo)
      );

      const fechaVencimiento = obtenerFecha(
        registro.fecha_vencimiento
      );

      const estado = obtenerTexto(
        registro.estado_instalacion
      ).trim();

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
    }, [instalaciones, equipos, hoy.getDate()]);

  // Resumen del inventario de licencias.
  const resumenLicencias = useMemo(() => {
    const total = licencias.length;

    return {
      total,
      disponibles: licencias.filter(
        (item) =>
          item.estado_licencia?.toLowerCase() === "disponible"
      ).length,
      asignadas: licencias.filter(
        (item) =>
          item.estado_licencia?.toLowerCase() === "asignada"
      ).length,
      vencidas: licencias.filter(
        (item) =>
          item.estado_licencia?.toLowerCase() === "vencida"
      ).length,
      bajas: licencias.filter(
        (item) =>
          item.estado_licencia?.toLowerCase() === "baja"
      ).length,
    };
  }, [licencias]);

  // Resumen de instalaciones.
  const resumen = useMemo(() => ({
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
  }), [datos]);

  // Filtrar instalaciones.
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
        item.estadoTexto.toLowerCase() ===
          filtroEstado.toLowerCase();

      return coincideBusqueda && coincideEstado;
    });
  }, [datos, busqueda, filtroEstado]);

  // Formato de fechas.
  const formatoFecha = (fecha) => {
    if (!fecha) return "—";

    const valor = obtenerFecha(fecha);
    if (!valor) return "—";

    return valor.toLocaleDateString("es-MX");
  };

  // Clases de estado de instalación.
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

      {/* INVENTARIO DE LICENCIAS */}
      <div className="software-panel">
        <div className="software-panel-encabezado">
          <div>
            <h3>Inventario de licencias</h3>
            <p>
              Licencias adquiridas, disponibles para asignación o
              vinculadas a instalaciones de software.
            </p>
          </div>

          <button
            type="button"
            className="btn-registrar-licencia"
            onClick={abrirFormulario}
          >
            + Registrar licencia
          </button>
        </div>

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
              </tr>
            </thead>

            <tbody>
              {licencias.length > 0 ? (
                licencias.map((licencia) => (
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
                        className={`software-estado software-licencia-${String(
                          licencia.estado_licencia || "otro"
                        ).toLowerCase()}`}
                      >
                        {licencia.estado_licencia || "Sin estado"}
                      </span>
                    </td>
                    <td>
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
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="software-vacio">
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

      {/* FORMULARIO DE REGISTRO DE LICENCIA */}
      {mostrarFormulario && (
        <div className="software-formulario-fondo">
          <div className="software-formulario-modal">
            <div className="software-formulario-encabezado">
              <h2>Registrar licencia de software</h2>

              <button
                type="button"
                onClick={cerrarFormulario}
                disabled={guardando}
              >
                ×
              </button>
            </div>

            <form onSubmit={guardarLicencia}>
              <h3>Información del software</h3>

              <div className="software-formulario-grid">
                <div>
                  <label>Nombre del software *</label>
                  <input
                    type="text"
                    name="nombre_software"
                    value={formulario.nombre_software}
                    onChange={actualizarCampo}
                    maxLength="300"
                    placeholder="Ej. Microsoft Office"
                    required
                  />
                </div>

                <div>
                  <label>Fabricante</label>
                  <input
                    type="text"
                    name="fabricante"
                    value={formulario.fabricante}
                    onChange={actualizarCampo}
                    maxLength="200"
                    placeholder="Ej. Microsoft"
                  />
                </div>

                <div>
                  <label>Versión</label>
                  <input
                    type="text"
                    name="version"
                    value={formulario.version}
                    onChange={actualizarCampo}
                    maxLength="100"
                    placeholder="Versión del software"
                  />
                </div>

                <div>
                  <label>Tipo de licencia</label>
                  <input
                    type="text"
                    name="tipo_licencia"
                    value={formulario.tipo_licencia}
                    onChange={actualizarCampo}
                    maxLength="100"
                    placeholder="Ej. Suscripción, perpetua..."
                  />
                </div>
              </div>

              <h3>Adquisición de la licencia</h3>

              <div className="software-formulario-grid">
                <div>
                  <label>Proveedor *</label>
                  <select
                    name="id_proveedor"
                    value={formulario.id_proveedor}
                    onChange={actualizarCampo}
                    required
                  >
                    <option value="">Selecciona un proveedor</option>

                    {proveedoresActivos.map((proveedor) => (
                      <option
                        key={proveedor.id_proveedor}
                        value={proveedor.id_proveedor}
                      >
                        {proveedor.razon_social}
                      </option>
                    ))}
                  </select>

                  {proveedoresActivos.length === 0 && (
                    <small>
                      No hay proveedores activos. Registra o activa un
                      proveedor antes de continuar.
                    </small>
                  )}
                </div>

                <div>
                  <label>Número de factura *</label>
                  <input
                    type="text"
                    name="numero_factura"
                    value={formulario.numero_factura}
                    onChange={actualizarCampo}
                    maxLength="100"
                    placeholder="Número de factura"
                    required
                  />
                </div>

                <div>
                  <label>Fecha de compra *</label>
                  <input
                    type="date"
                    name="fecha_compra"
                    value={formulario.fecha_compra}
                    onChange={actualizarCampo}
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
                  />
                </div>
              </div>

              <h3>Clave individual de licencia</h3>

              <div className="software-formulario-campo-completo">
                <label>Clave de licencia *</label>
                <input
                  type="password"
                  name="clave_protegida"
                  value={formulario.clave_protegida}
                  onChange={actualizarCampo}
                  maxLength="900"
                  placeholder="Introduce la clave de licencia"
                  autoComplete="new-password"
                  required
                />
                <small>
                  La clave se enviará al servidor para almacenarse cifrada.
                  No se mostrará en el inventario.
                </small>
              </div>

              <div className="software-formulario-campo-completo">
                <label>Observaciones</label>
                <textarea
                  name="observaciones"
                  value={formulario.observaciones}
                  onChange={actualizarCampo}
                  maxLength="1000"
                  rows="3"
                  placeholder="Información adicional sobre la adquisición..."
                />
              </div>

              {mensajeFormulario && (
                <p className="software-formulario-mensaje">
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

                <button
                  type="submit"
                  disabled={guardando || proveedoresActivos.length === 0}
                >
                  {guardando ? "Registrando..." : "Registrar licencia"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESUMEN DE INSTALACIONES */}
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

      {/* REGISTROS DE SOFTWARE INSTALADO */}
      <div className="software-panel">
        <div className="software-panel-encabezado">
          <div>
            <h3>Registros de software</h3>
            <p>
              Información obtenida de las instalaciones registradas en
              el sistema.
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
                        className={`software-estado ${claseEstado(
                          registro.estadoTexto
                        )}`}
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
        Por seguridad, este módulo únicamente indica si existe una clave
        registrada. No muestra claves de licencia ni información cifrada.
      </p>
    </section>
  );
}

export default AsignacionesSoft;
