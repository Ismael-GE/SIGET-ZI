
import React, { useEffect, useMemo, useState } from "react";
import { obtenerAuditoria } from "../services/administracionService";
import "./Auditoria.css";

function Auditoria({ registros = [] }) {
  const [registrosActuales, setRegistrosActuales] = useState(
    Array.isArray(registros) ? registros : []
  );
  const [busqueda, setBusqueda] = useState("");
  const [filtroModulo, setFiltroModulo] = useState("Todos");
  const [filtroResultado, setFiltroResultado] = useState("Todos");
  const [cargando, setCargando] = useState(false);
  const [errorActualizacion, setErrorActualizacion] = useState("");

  useEffect(() => {
    setRegistrosActuales(
      Array.isArray(registros) ? registros : []
    );
  }, [registros]);

  const listaRegistros = registrosActuales;

  const actualizarRegistros = async () => {
    if (cargando) return;

    setCargando(true);
    setErrorActualizacion("");

    try {
      const respuesta = await obtenerAuditoria();

      if (!Array.isArray(respuesta)) {
        throw new Error(
          "El servidor devolvió un formato de datos no válido."
        );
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

  const resultados = useMemo(
    () => [
      "Todos",
      ...new Set(
        listaRegistros
          .map((registro) => registro.resultado)
          .filter(Boolean)
      ),
    ],
    [listaRegistros]
  );

  const registrosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();

    return listaRegistros.filter((registro) => {
      const coincideBusqueda =
        !termino ||
        [
          registro.nombre_usuario,
          registro.id_usuario,
          registro.modulo,
          registro.accion,
          registro.tabla_afectada,
          registro.id_registro_afectado,
          registro.descripcion,
          registro.resultado,
          registro.direccion_ip,
        ].some((valor) =>
          String(valor ?? "").toLowerCase().includes(termino)
        );

      const coincideModulo =
        filtroModulo === "Todos" ||
        registro.modulo === filtroModulo;

      const coincideResultado =
        filtroResultado === "Todos" ||
        registro.resultado === filtroResultado;

      return coincideBusqueda && coincideModulo && coincideResultado;
    });
  }, [
    listaRegistros,
    busqueda,
    filtroModulo,
    filtroResultado,
  ]);

  const formatoFecha = (fecha) => {
    if (!fecha) return "Sin fecha";

    const fechaConvertida = new Date(fecha);

    if (Number.isNaN(fechaConvertida.getTime())) {
      return "Fecha no válida";
    }

    return fechaConvertida.toLocaleString("es-MX");
  };

  return (
    <div className="auditoria-container">
      <div className="auditoria-encabezado">
        <div>
          <h2>Auditoría</h2>
          <p>
            Historial de actividades y operaciones realizadas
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
          <span>Total de registros</span>
          <strong>{listaRegistros.length}</strong>
        </div>

        <div className="auditoria-indicador">
          <span>Resultados correctos</span>
          <strong>
            {listaRegistros.filter(
              (registro) =>
                String(registro.resultado || "").toLowerCase() === "correcto"
            ).length}
          </strong>
        </div>

        <div className="auditoria-indicador">
          <span>Resultados con error</span>
          <strong>
            {listaRegistros.filter(
              (registro) =>
                String(registro.resultado || "").toLowerCase() === "error"
            ).length}
          </strong>
        </div>

        <div className="auditoria-indicador">
          <span>Registros mostrados</span>
          <strong>{registrosFiltrados.length}</strong>
        </div>
      </div>

      <div className="auditoria-filtros">
        <div className="auditoria-busqueda">
          <label htmlFor="auditoria-busqueda">Buscar actividad</label>
          <input
            id="auditoria-busqueda"
            type="text"
            placeholder="Usuario, acción, descripción, IP..."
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

        <div>
          <label htmlFor="auditoria-resultado">Resultado</label>
          <select
            id="auditoria-resultado"
            value={filtroResultado}
            onChange={(e) => setFiltroResultado(e.target.value)}
          >
            {resultados.map((resultado) => (
              <option key={resultado} value={resultado}>
                {resultado}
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
            setFiltroResultado("Todos");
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
              <th>Acción</th>
              <th>Tabla / recurso</th>
              <th>ID afectado</th>
              <th>Descripción</th>
              <th>Resultado</th>
              <th>Dirección IP</th>
            </tr>
          </thead>

          <tbody>
            {registrosFiltrados.length > 0 ? (
              registrosFiltrados.map((registro) => (
                <tr key={registro.id_registro_actividad}>
                  <td>{formatoFecha(registro.fecha_hora)}</td>
                  <td>
                    {registro.nombre_usuario ||
                      registro.id_usuario ||
                      "Sistema"}
                  </td>
                  <td>{registro.modulo || "—"}</td>
                  <td>{registro.accion || "—"}</td>
                  <td>{registro.tabla_afectada || "—"}</td>
                  <td>{registro.id_registro_afectado ?? "—"}</td>
                  <td className="auditoria-descripcion">
                    {registro.descripcion || "Sin descripción"}
                  </td>
                  <td>
                    <span
                      className={`auditoria-resultado ${
                        String(registro.resultado || "").toLowerCase() === "correcto"
                          ? "auditoria-correcto"
                          : String(registro.resultado || "").toLowerCase() === "error"
                            ? "auditoria-error"
                            : "auditoria-otro"
                      }`}
                    >
                      {registro.resultado || "Sin resultado"}
                    </span>
                  </td>
                  <td>{registro.direccion_ip || "—"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="9" className="auditoria-vacio">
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
