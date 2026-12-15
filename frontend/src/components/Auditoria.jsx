
import React, { useEffect, useMemo, useState } from "react";
import { obtenerAuditoria } from "../services/administracionService";
import "./Auditoria.css";

function Auditoria({ registros = [] }) {
  const [registrosActuales, setRegistrosActuales] = useState(
    Array.isArray(registros) ? registros : []
  );
  const [busqueda, setBusqueda] = useState("");
  const [filtroModulo, setFiltroModulo] = useState("Todos");
  const [cargando, setCargando] = useState(false);
  const [errorActualizacion, setErrorActualizacion] = useState("");

  useEffect(() => {
    setRegistrosActuales(Array.isArray(registros) ? registros : []);
  }, [registros]);

  const listaRegistros = registrosActuales;

  const actualizarRegistros = async () => {
    if (cargando) return;

    setCargando(true);
    setErrorActualizacion("");

    try {
      const respuesta = await obtenerAuditoria();

      if (!Array.isArray(respuesta)) {
        throw new Error("El servidor devolvió un formato de datos no válido.");
      }

      setRegistrosActuales(respuesta);
    } catch (error) {
      setErrorActualizacion(
        error.message || "No fue posible actualizar la auditoría."
      );
    } finally {
      setCargando(false);
    }
  };

  // Traduce los métodos HTTP a actividades comprensibles.
  const obtenerActividad = (registro) => {
    const accionOriginal = String(registro.accion || "").trim();

    if (!accionOriginal) return "Actividad registrada";

    const metodo = accionOriginal
      .match(/\b(POST|PUT|PATCH|DELETE|GET)\b/i)?.[0]
      ?.toUpperCase();

    const equivalencias = {
      POST: "Registró",
      PUT: "Modificó",
      PATCH: "Actualizó",
      DELETE: "Eliminó",
      GET: "Consultó",
    };

    if (metodo && equivalencias[metodo]) {
      return equivalencias[metodo];
    }

    const accionNormalizada = accionOriginal.toLowerCase();

    if (
      accionNormalizada.includes("insert") ||
      accionNormalizada.includes("crear") ||
      accionNormalizada.includes("registro") ||
      accionNormalizada.includes("alta")
    ) {
      return "Registró";
    }

    if (
      accionNormalizada.includes("update") ||
      accionNormalizada.includes("editar") ||
      accionNormalizada.includes("modific") ||
      accionNormalizada.includes("actualiz")
    ) {
      return "Modificó";
    }

    if (
      accionNormalizada.includes("delete") ||
      accionNormalizada.includes("elimin") ||
      accionNormalizada.includes("baja")
    ) {
      return "Eliminó";
    }

    if (accionNormalizada.includes("consult")) {
      return "Consultó";
    }

    if (
      !accionOriginal.includes("/") &&
      !accionOriginal.includes("\\")
    ) {
      return accionOriginal;
    }

    return "Realizó una operación";
  };

  // Evita mostrar rutas técnicas como detalle de una actividad.
  const obtenerDetalle = (registro) => {
    const descripcion = String(registro.descripcion || "").trim();

    const contieneRutaTecnica =
      /\/api\/|https?:\/\/|^\s*(GET|POST|PUT|PATCH|DELETE)\b/i.test(
        descripcion
      );

    const contieneSoloRuta =
      /^\/[a-zA-Z0-9_./?=&%-]+$/.test(descripcion);

    if (
      descripcion &&
      !contieneRutaTecnica &&
      !contieneSoloRuta
    ) {
      return descripcion;
    }

    const modulo = registro.modulo || "el sistema";
    const actividad = obtenerActividad(registro);
    const idAfectado = registro.id_registro_afectado;

    let detalle = `${actividad} información en el módulo ${modulo}.`;

    if (idAfectado !== null && idAfectado !== undefined) {
      detalle += ` Registro relacionado: ${idAfectado}.`;
    }

    return detalle;
  };

  const modulos = useMemo(
    () => [
      "Todos",
      ...new Set(
        listaRegistros
          .map((registro) => registro.modulo)
          .filter(Boolean)
      ),
    ],
    [listaRegistros]
  );

  const registrosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return listaRegistros.filter((registro) => {
      const actividad = obtenerActividad(registro);
      const detalle = obtenerDetalle(registro);

      const coincideBusqueda =
        !termino ||
        [
          registro.nombre_usuario,
          registro.modulo,
          actividad,
          detalle,
        ].some((valor) =>
          String(valor ?? "").toLowerCase().includes(termino)
        );

      const coincideModulo =
        filtroModulo === "Todos" ||
        registro.modulo === filtroModulo;

      return coincideBusqueda && coincideModulo;
    });
  }, [listaRegistros, busqueda, filtroModulo]);

  // SQL Server entrega la fecha sin zona horaria.
  // El backend puede serializarla con una Z al convertirla a JSON.
  // En ese caso conservamos sus componentes originales para no
  // desplazar la hora seis horas al convertirla nuevamente.

const formatoFecha = (fecha) => {
  if (!fecha) return "Sin fecha";

  const valor = String(fecha).trim();

  const coincidencia = valor.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})/
  );

  if (coincidencia) {
    const [, anio, mes, dia, hora, minuto, segundo] = coincidencia;

    const hora24 = Number(hora);
    const sufijo = hora24 >= 12 ? "p. m." : "a. m.";
    const hora12 = hora24 % 12 || 12;

    return `${dia}/${mes}/${anio}, ${String(hora12).padStart(2, "0")}:${minuto}:${segundo} ${sufijo}`;
  }

  const fechaConvertida = new Date(fecha);

  if (Number.isNaN(fechaConvertida.getTime())) {
    return "Fecha no válida";
  }

  return fechaConvertida.toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    hour12: true,
  });
};


  return (
    <div className="auditoria-container">
      <div className="auditoria-encabezado">
        <div>
          <h2>Auditoría</h2>
          <p>
            Historial de actividades realizadas por los usuarios
            en el sistema SIGET-ZI.
          </p>
          <span className="auditoria-alcance">
            Se muestran hasta 500 registros recientes.
          </span>
        </div>

        <button
          type="button"
          className="auditoria-actualizar"
          onClick={actualizarRegistros}
          disabled={cargando}
        >
          {cargando ? "Actualizando..." : "Actualizar registros"}
        </button>
      </div>

      {errorActualizacion && (
        <div className="auditoria-mensaje-error" role="alert">
          {errorActualizacion}
        </div>
      )}

      {cargando && (
        <div className="auditoria-mensaje-carga" role="status">
          Consultando los registros de auditoría...
        </div>
      )}

      <div className="auditoria-resumen">
        <div className="auditoria-indicador">
          <span>Total de actividades</span>
          <strong>{listaRegistros.length}</strong>
        </div>

        <div className="auditoria-indicador">
          <span>Módulos registrados</span>
          <strong>{Math.max(modulos.length - 1, 0)}</strong>
        </div>

        <div className="auditoria-indicador">
          <span>Actividades mostradas</span>
          <strong>{registrosFiltrados.length}</strong>
        </div>
      </div>

      <div className="auditoria-filtros">
        <div className="auditoria-busqueda">
          <label htmlFor="auditoria-busqueda">
            Buscar actividad
          </label>
          <input
            id="auditoria-busqueda"
            type="text"
            placeholder="Usuario, módulo, actividad o detalle..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="auditoria-modulo">Módulo</label>
          <select
            id="auditoria-modulo"
            value={filtroModulo}
            onChange={(e) => setFiltroModulo(e.target.value)}
          >
            {modulos.map((modulo) => (
              <option key={modulo} value={modulo}>
                {modulo}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="auditoria-limpiar"
          onClick={() => {
            setBusqueda("");
            setFiltroModulo("Todos");
          }}
        >
          Limpiar filtros
        </button>
      </div>

      <div className="auditoria-tabla-contenedor">
        <table className="auditoria-tabla">
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Usuario</th>
              <th>Módulo</th>
              <th>Actividad realizada</th>
              <th>Detalle de la actividad</th>
            </tr>
          </thead>

          <tbody>
            {registrosFiltrados.length > 0 ? (
              registrosFiltrados.map((registro, indice) => (
                <tr
                  key={
                    registro.id_registro_actividad ??
                    `${registro.fecha_hora}-${indice}`
                  }
                >
                  <td>{formatoFecha(registro.fecha_hora)}</td>

                  <td>
                    {registro.nombre_usuario || "Sistema"}
                  </td>

                  <td>{registro.modulo || "—"}</td>

                  <td>{obtenerActividad(registro)}</td>

                  <td className="auditoria-descripcion">
                    {obtenerDetalle(registro)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="auditoria-vacio">
                  {listaRegistros.length === 0
                    ? "No hay registros de actividad disponibles."
                    : "No se encontraron actividades con los filtros seleccionados."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default Auditoria;
