
import { useMemo, useState } from "react";
import "./AsignacionesSoft.css";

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

  const resultado = new Date(fecha);
  return Number.isNaN(resultado.getTime()) ? null : resultado;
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

function AsignacionesSoft({
  equipos = [],
  instalaciones = [],
  licencias = [],
}) {  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  const datos = useMemo(() => {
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

      const claveRegistrada = Boolean(
        registro.clave_registrada ??
        registro.tiene_clave ??
        registro.clave_protegida
      );

      return {
        ...registro,
        equipoTexto: obtenerNombreEquipo(equipo),
        estadoTexto: estado || "Sin estado",
        situacionLicencia,
        claveRegistrada,
      };
    });
  }, [instalaciones, equipos]);

  const resumenLicencias = useMemo(() => {
    const total = licencias.length;

    return {
      total,
      disponibles: licencias.filter(
        (item) => item.estado_licencia?.toLowerCase() === "disponible"
      ).length,
      asignadas: licencias.filter(
        (item) => item.estado_licencia?.toLowerCase() === "asignada"
      ).length,
      vencidas: licencias.filter(
        (item) => item.estado_licencia?.toLowerCase() === "vencida"
      ).length,
      bajas: licencias.filter(
        (item) => item.estado_licencia?.toLowerCase() === "baja"
      ).length,
    };
  }, [licencias]);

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

  const registrosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return datos.filter((item) => {
      const coincideBusqueda = [
        item.nombre,
        item.fabricante,
        item.version,
        item.tipo_licencia,
        item.equipoTexto,
      ].some((valor) => obtenerTexto(valor).toLowerCase().includes(termino));

      const coincideEstado =
        filtroEstado === "Todos" ||
        item.estadoTexto.toLowerCase() === filtroEstado.toLowerCase();

      return coincideBusqueda && coincideEstado;
    });
  }, [datos, busqueda, filtroEstado]);

  const formatoFecha = (fecha) => {
    if (!fecha) return "—";

    const valor = obtenerFecha(fecha);
    if (!valor) return "—";

    return valor.toLocaleDateString("es-MX");
  };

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

      <div className="software-panel">
        <div className="software-panel-encabezado">
          <div>
            <h3>Inventario de licencias</h3>
            <p>
              Licencias adquiridas, disponibles para asignación o vinculadas
              a instalaciones de software.
            </p>
          </div>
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
                      <span className={`software-estado ${claseEstado(registro.estadoTexto)}`}>
                        {registro.estadoTexto}
                      </span>
                    </td>
                    <td>
                      <span className={
                        registro.claveRegistrada
                          ? "software-clave-si"
                          : "software-clave-no"
                      }>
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
