import { useEffect, useState } from "react";
import { obtenerResumenReportes, obtenerActivosPorEstado } from "../services/administracionService";
import "./Reportes.css";

function Reportes() {
  const [resumen, setResumen] = useState(null);
  const [estados, setEstados] = useState([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    Promise.all([obtenerResumenReportes(), obtenerActivosPorEstado()])
      .then(([datosResumen, datosEstados]) => {
        if (!activo) return;
        setResumen(datosResumen);
        setEstados(datosEstados);
      })
      .catch((err) => { if (activo) setError(err.message || "No fue posible generar los reportes."); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, []);

  if (cargando) return <section className="reportes-container"><h2>Reportes</h2><p>Consultando información real de SIGET-ZI...</p></section>;
  if (error) return <section className="reportes-container"><h2>Reportes</h2><p role="alert">{error}</p></section>;
  if (!resumen) return <section className="reportes-container"><h2>Reportes</h2><p>No hay información disponible para mostrar.</p></section>;

  const indicadores = [
    ["Activos registrados", resumen.total_activos],
    ["Colaboradores registrados", resumen.total_colaboradores],
    ["Proveedores registrados", resumen.total_proveedores],
    ["Incidencias registradas", resumen.total_incidencias],
    ["Mantenimientos registrados", resumen.total_mantenimientos],
    ["Garantías vigentes", resumen.garantias_vigentes],
    ["Instalaciones de software", resumen.total_instalaciones_software]
  ];

  return <section className="reportes-container">
    <header><h2>Reportes de SIGET-ZI</h2><p>Indicadores calculados directamente desde las tablas de SQL Server.</p></header>
    <div className="reportes-indicadores">
      {indicadores.map(([titulo, valor]) => <article className="reporte-indicador" key={titulo}><span>{titulo}</span><strong>{Number(valor ?? 0).toLocaleString("es-MX")}</strong></article>)}
    </div>
    <section className="reporte-resultados"><h3>Activos por estado</h3><table><thead><tr><th>Estado</th><th>Total de activos</th></tr></thead><tbody>
      {estados.map((fila) => <tr key={fila.estado}><td>{fila.estado}</td><td>{Number(fila.total).toLocaleString("es-MX")}</td></tr>)}
      {!estados.length && <tr><td colSpan="2">No hay registros para este reporte.</td></tr>}
    </tbody></table></section>
  </section>;
}
export default Reportes;
