
import { useState } from "react";
import {
  registrarUbicacion,
  actualizarUbicacion,
  cambiarEstadoUbicacion,
  obtenerUbicacionesGestion,
} from "../services/administracionService";
import "./Ubicaciones.css";

const formularioInicial = {
  id_sede: "",
  nombre: "",
  edificio: "",
  piso: "",
  zona: "",
  oficina: "",
  referencia: "",
  habilitado: true,
};

function Ubicaciones({ ubicaciones = [], setUbicaciones, sedes = [] }) {
  const [formulario, setFormulario] = useState(formularioInicial);
  const [busqueda, setBusqueda] = useState("");
  const [ubicacionEditando, setUbicacionEditando] = useState(null);

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: name === "habilitado" ? value === "true" : value,
    }));
  };

  const limpiarFormulario = () => {
    setFormulario({ ...formularioInicial });
    setUbicacionEditando(null);
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();

    if (!formulario.id_sede || !formulario.nombre.trim()) {
      alert("Selecciona una sede y escribe el nombre de la ubicación.");
      return;
    }

    try {
      const datos = {
        ...formulario,
        id_sede: Number(formulario.id_sede),
        nombre: formulario.nombre.trim(),
      };

      if (ubicacionEditando !== null) {
        await actualizarUbicacion(ubicacionEditando, datos);
      } else {
        await registrarUbicacion(datos);
      }

      setUbicaciones(await obtenerUbicacionesGestion());
      limpiarFormulario();
      alert(
        ubicacionEditando !== null
          ? "Ubicación actualizada correctamente."
          : "Ubicación registrada correctamente."
      );
    } catch (error) {
      alert(error.message || "No fue posible guardar la ubicación.");
    }
  };

  const editarUbicacion = (ubicacion) => {
    setFormulario({
      id_sede: String(ubicacion.id_sede || ""),
      nombre: ubicacion.nombre || "",
      edificio: ubicacion.edificio || "",
      piso: ubicacion.piso || "",
      zona: ubicacion.zona || "",
      oficina: ubicacion.oficina || "",
      referencia: ubicacion.referencia || "",
      habilitado: Boolean(ubicacion.habilitado),
    });

    setUbicacionEditando(ubicacion.id_ubicacion);
  };

  const cambiarEstadoUbicacionLocal = async (ubicacion) => {
    const nuevoEstado = !Boolean(ubicacion.habilitado);
    const accion = nuevoEstado ? "habilitar" : "deshabilitar";

    const confirmar = window.confirm(
      `¿Deseas ${accion} la ubicación "${ubicacion.nombre}"?`
    );

    if (!confirmar) return;

    try {
      await cambiarEstadoUbicacion(
        ubicacion.id_ubicacion,
        nuevoEstado
      );

      setUbicaciones(await obtenerUbicacionesGestion());

      if (!nuevoEstado && ubicacionEditando === ubicacion.id_ubicacion) {
        limpiarFormulario();
      }

      alert(`Ubicación ${nuevoEstado ? "habilitada" : "deshabilitada"} correctamente.`);
    } catch (error) {
      alert(error.message || `No fue posible ${accion} la ubicación.`);
    }
  };

  const ubicacionesFiltradas = ubicaciones.filter((ubicacion) => {
    const texto = busqueda.toLowerCase();

    return (
      ubicacion.nombre?.toLowerCase().includes(texto) ||
      ubicacion.sede?.toLowerCase().includes(texto) ||
      ubicacion.edificio?.toLowerCase().includes(texto) ||
      ubicacion.piso?.toLowerCase().includes(texto) ||
      ubicacion.oficina?.toLowerCase().includes(texto) ||
      ubicacion.referencia?.toLowerCase().includes(texto)
    );
  });

  return (
    <section className="ubicaciones-container">
      <div className="ubicaciones-encabezado">
        <div>
          <h2>Ubicaciones</h2>
          <p>
            Administra las ubicaciones físicas de los equipos tecnológicos.
          </p>
        </div>

        <div className="ubicaciones-total">
          <span>Total de ubicaciones</span>
          <strong>{ubicaciones.length}</strong>
        </div>
      </div>

      <form className="ubicaciones-formulario" onSubmit={manejarEnvio}>
        <h3>
          {ubicacionEditando !== null
            ? "Editar ubicación"
            : "Registrar ubicación"}
        </h3>

        <div className="ubicaciones-grid">
          <div className="ubicaciones-campo">
            <label>Sede *</label>
            <select
              name="id_sede"
              value={formulario.id_sede}
              onChange={manejarCambio}
              required
            >
              <option value="">Selecciona una sede</option>
              {sedes.map((sede) => (
                <option key={sede.id_sede} value={sede.id_sede}>
                  {sede.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="ubicaciones-campo">
            <label>Nombre de la ubicación *</label>
            <input
              type="text"
              name="nombre"
              value={formulario.nombre}
              onChange={manejarCambio}
              placeholder="Ej. Oficina de TI"
              maxLength={100}
              required
            />
          </div>

          <div className="ubicaciones-campo">
            <label>Edificio o sede</label>
            <input
              type="text"
              name="edificio"
              value={formulario.edificio}
              onChange={manejarCambio}
              placeholder="Nombre del edificio o sede"
            />
          </div>

          <div className="ubicaciones-campo">
            <label>Piso</label>
            <input
              type="text"
              name="piso"
              value={formulario.piso}
              onChange={manejarCambio}
              placeholder="Ej. Planta baja, piso 1"
            />
          </div>

          <div className="ubicaciones-campo">
            <label>Oficina o área</label>
            <input
              type="text"
              name="oficina"
              value={formulario.oficina}
              onChange={manejarCambio}
              placeholder="Ej. Soporte técnico"
            />
          </div>

          <div className="ubicaciones-campo ubicaciones-campo-completo">
            <label>Descripción</label>
            <textarea
              name="referencia"
              value={formulario.referencia}
              onChange={manejarCambio}
              placeholder="Información adicional de la ubicación"
              rows="3"
            />
          </div>

          <div className="ubicaciones-campo">
            <label>Estado</label>
            <select
              name="habilitado"
              value={String(formulario.habilitado)}
              onChange={manejarCambio}
            >
              <option value="true">Activo</option>
              <option value="false">Inactivo</option>
            </select>
          </div>
        </div>

        <div className="ubicaciones-acciones-formulario">
          <button type="submit" className="ubicaciones-btn-guardar">
            {ubicacionEditando !== null
              ? "Guardar cambios"
              : "Registrar ubicación"}
          </button>

          {ubicacionEditando !== null && (
            <button
              type="button"
              className="ubicaciones-btn-cancelar"
              onClick={limpiarFormulario}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>

      <div className="ubicaciones-listado">
        <div className="ubicaciones-listado-encabezado">
          <div>
            <h3>Ubicaciones registradas</h3>
            <p>Consulta y administra las ubicaciones disponibles.</p>
          </div>

          <input
            type="search"
            className="ubicaciones-busqueda"
            placeholder="Buscar ubicación..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="ubicaciones-tabla-contenedor">
          <table className="ubicaciones-tabla">
            <thead>
              <tr>
                <th>Ubicación</th>
                <th>Edificio / sede</th>
                <th>Piso</th>
                <th>Oficina / área</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {ubicacionesFiltradas.length > 0 ? (
                ubicacionesFiltradas.map((ubicacion) => (
                  <tr key={ubicacion.id_ubicacion}>
                    <td>{ubicacion.nombre}</td>
                    <td>{ubicacion.edificio || "—"}</td>
                    <td>{ubicacion.piso || "—"}</td>
                    <td>{ubicacion.oficina || "—"}</td>
                    <td>
                      <span
                        className={`ubicaciones-estado ${
                          Boolean(ubicacion.habilitado)
                            ? "estado-activo"
                            : "estado-inactivo"
                        }`}
                      >
                        {Boolean(ubicacion.habilitado) ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td>
                      <div className="ubicaciones-acciones-tabla">
                        <button
                          type="button"
                          onClick={() => editarUbicacion(ubicacion)}
                          className="ubicaciones-btn-editar"
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            cambiarEstadoUbicacionLocal(ubicacion)
                          }
                          className="ubicaciones-btn-eliminar"
                        >
                          {Boolean(ubicacion.habilitado)
                            ? "Deshabilitar"
                            : "Habilitar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="ubicaciones-vacio">
                    No hay ubicaciones para mostrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export default Ubicaciones;
