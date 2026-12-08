import { useEffect, useState } from "react";
import { obtenerEstadoSistema } from "../services/administracionService";

function Configuracion() {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    obtenerEstadoSistema().then(setEstado).catch((e) => setError(e.message));
  }, []);
  return (
    <section className="configuracion-container">
      <div className="configuracion-intro">
        <h2>Administración del sistema</h2>
        <p>Estado de los servicios y conexión con la base de datos.</p>
      </div>
      <div className="configuracion-grid">
        <article className="configuracion-card">
          <div className="configuracion-icon">⚙</div>
          <h3>API SIGET-ZI</h3>
          <p>{error || (estado ? "Servicio HTTP disponible." : "Comprobando servicio...")}</p>
          <span>{error ? "No disponible" : estado ? "Activa" : "Comprobando"}</span>
        </article>
        <article className="configuracion-card">
          <div className="configuracion-icon">▤</div>
          <h3>SQL Server</h3>
          <p>{estado?.base_datos || "La base de datos aún no ha sido comprobada."}</p>
          <span>{estado?.sql_server === "conectado" ? "Conectado" : error ? "Sin conexión" : "Pendiente"}</span>
        </article>
        <article className="configuracion-card">
          <div className="configuracion-icon">⌖</div>
          <h3>Parámetros generales</h3>
          <p>El Diccionario de Datos proporcionado no define una tabla de configuración general. Los parámetros de conexión se administran mediante variables de entorno, sin modificar la base de datos.</p>
          <span>Configuración por entorno</span>
        </article>
      </div>
    </section>
  );
}
export default Configuracion;
