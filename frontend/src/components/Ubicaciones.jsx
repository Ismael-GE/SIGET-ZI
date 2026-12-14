
import { useMemo, useState } from "react";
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

function textoSeguro(valor) {
  return String(valor ?? "").toLocaleLowerCase("es-MX");
}

function Ubicaciones({
  ubicaciones = [],
  setUbicaciones,
  sedes = [],
}) {
  const [formulario, setFormulario] = useState({ ...formularioInicial });
  const [busqueda, setBusqueda] = useState("");
  const [ubicacionEditando, setUbicacionEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(null);

  const listaUbicaciones = Array.isArray(ubicaciones) ? ubicaciones : [];
  const listaSedes = Array.isArray(sedes) ? sedes : [];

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

  const recargarUbicaciones = async () => {
    const datos = await obtenerUbicacionesGestion();

    if (typeof setUbicaciones === "function") {
      setUbicaciones(Array.isArray(datos) ? datos : []);
    }
  };

  const manejarEnvio = async (e) => {
    e.preventDefault();

    if (guardando) return;

    const idSede = Number(formulario.id_sede);
    const nombre = formulario.nombre.trim();

    if (!Number.isSafeInteger(idSede) || idSede <= 0) {
      alert("Selecciona una sede válida.");
      return;
    }

    if (!nombre) {
      alert("Escribe el nombre de la ubicación.");
      return;
    }

    const datos = {
      id_sede: idSede,
      nombre,
      edificio: formulario.edificio.trim(),
      piso: formulario.piso.trim(),
      zona: formulario.zona.trim(),
      oficina: formulario.oficina.trim(),
      referencia: formulario.referencia.trim(),
      habilitado: Boolean(formulario.habilitado),
    };

    setGuardando(true);

    try {
      const estabaEditando = ubicacionEditando !== null;

      if (estabaEditando) {
        await actualizarUbicacion(ubicacionEditando, datos);
      } else {
        await registrarUbicacion(datos);
      }

      await recargarUbicaciones();
      limpiarFormulario();

      alert(
        estabaEditando
          ? "Ubicación actualizada correctamente."
          : "Ubicación registrada correctamente."
      );
    } catch (error) {
      alert(error.message || "No fue posible guardar la ubicación.");
    } finally {
      setGuardando(false);
    }
  };

  const editarUbicacion = (ubicacion) => {
    setFormulario({
      id_sede: String(ubicacion.id_sede ?? ""),
      nombre: ubicacion.nombre ?? "",
      edificio: ubicacion.edificio ?? "",
      piso: ubicacion.piso ?? "",
      zona: ubicacion.zona ?? "",
      oficina: ubicacion.oficina ?? "",
      referencia: ubicacion.referencia ?? "",
      habilitado:
        ubicacion.habilitado === true ||
        ubicacion.habilitado === 1 ||
        ubicacion.habilitado === "1",
    });

    setUbicacionEditando(ubicacion.id_ubicacion);
  };

  const cambiarEstadoUbicacionLocal = async (ubicacion) => {
    if (cambiandoEstado !== null) return;

    const estaHabilitada =
      ubicacion.habilitado === true ||
      ubicacion.habilitado === 1 ||
      ubicacion.habilitado === "1";

    const nuevoEstado = !estaHabilitada;
    const accion = nuevoEstado ? "habilitar" : "deshabilitar";

    const confirmar = window.confirm(
      `¿Deseas ${accion} la ubicación "${ubicacion.nombre}"?`
    );

    if (!confirmar) return;

    setCambiandoEstado(ubicacion.id_ubicacion);

    try {
      await cambiarEstadoUbicacion(
        ubicacion.id_ubicacion,
        nuevoEstado
      );

      await recargarUbicaciones();

      if (
        !nuevoEstado &&
        String(ubicacionEditando) === String(ubicacion.id_ubicacion)
      ) {
        limpiarFormulario();
      }

      alert(
        `Ubicación ${nuevoEstado ? "habilitada" : "deshabilitada"} correctamente.`
      );
    } catch (error) {
      alert(error.message || `No fue posible ${accion} la ubicación.`);
    } finally {
      setCambiandoEstado(null);
    }
  };

  const ubicacionesFiltradas = useMemo(() => {
    const texto = textoSeguro(busqueda.trim());

    if (!texto) return listaUbicaciones;

    return listaUbicaciones.filter((ubicacion) => {
      const campos = [
        ubicacion.nombre,
        ubicacion.sede,
        ubicacion.edificio,
        ubicacion.piso,
        ubicacion.zona,
        ubicacion.oficina,
        ubicacion.referencia,
      ];

      return campos.some((campo) => textoSeguro(campo).includes(texto));
    });
  }, [listaUbicaciones, busqueda]);

  const estaHabilitada = (ubicacion) =>
    ubicacion.habilitado === true ||
    ubicacion.habilitado === 1 ||
    ubicacion.habilitado === "1";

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
          <strong>{listaUbicaciones.length}</strong>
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
            <label htmlFor="ubicacion-id-sede">Sede *</label>
            <select
              id="ubicacion-id-sede"
              name="id_sede"
              value={formulario.id_sede}
              onChange={manejarCambio}
              required
            >
              <option value="">Selecciona una sede</option>
              {listaSedes.map((sede) => (
                <option key={sede.id_sede} value={sede.id_sede}>
                  {sede.nombre}
                  {sede.habilitado === false || sede.habilitado === 0
                    ? " (Inactiva)"
                    : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="ubicaciones-campo">
            <label htmlFor="ubicacion-nombre">Nombre de la ubicación *</label>
            <input
              id="ubicacion-nombre"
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
            <label htmlFor="ubicacion-edificio">Edificio o sede</label>
            <input
              id="ubicacion-edificio"
              type="text"
              name="edificio"
              value={formulario.edificio}
              onChange={manejarCambio}
              placeholder="Nombre del edificio o sede"
              maxLength={100}
            />
          </div>

          <div className="ubicaciones-campo">
            <label htmlFor="ubicacion-piso">Piso</label>
            <input
              id="ubicacion-piso"
              type="text"
              name="piso"
              value={formulario.piso}
              onChange={manejarCambio}
              placeholder="Ej. Planta baja, piso 1"
              maxLength={30}
            />
          </div>

          <div className="ubicaciones-campo">
            <label htmlFor="ubicacion-zona">Zona</label>
            <input
              id="ubicacion-zona"
              type="text"
              name="zona"
              value={formulario.zona}
              onChange={manejarCambio}
              placeholder="Ej. Ala norte, recepción"
              maxLength={100}
            />
          </div>

          <div className="ubicaciones-campo">
            <label htmlFor="ubicacion-oficina">Oficina o área</label>
            <input
              id="ubicacion-oficina"
              type="text"
              name="oficina"
              value={formulario.oficina}
              onChange={manejarCambio}
              placeholder="Ej. Soporte técnico"
              maxLength={50}
            />
          </div>

          <div className="ubicaciones-campo ubicaciones-campo-completo">
            <label htmlFor="ubicacion-referencia">Descripción</label>
            <textarea
              id="ubicacion-referencia"
              name="referencia"
              value={formulario.referencia}
              onChange={manejarCambio}
              placeholder="Información adicional de la ubicación"
              rows="3"
              maxLength={250}
            />
          </div>

          <div className="ubicaciones-campo">
            <label htmlFor="ubicacion-habilitado">Estado</label>
            <select
              id="ubicacion-habilitado"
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
          <button
            type="submit"
            className="ubicaciones-btn-guardar"
            disabled={guardando}
          >
            {guardando
              ? "Guardando..."
              : ubicacionEditando !== null
                ? "Guardar cambios"
                : "Registrar ubicación"}
          </button>

          {ubicacionEditando !== null && (
            <button
              type="button"
              className="ubicaciones-btn-cancelar"
              onClick={limpiarFormulario}
              disabled={guardando}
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
            aria-label="Buscar ubicación"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="ubicaciones-tabla-contenedor">
          <table className="ubicaciones-tabla">
            <thead>
              <tr>
                <th>Ubicación</th>
                <th>Sede</th>
                <th>Edificio</th>
                <th>Piso</th>
                <th>Zona</th>
                <th>Oficina / área</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {ubicacionesFiltradas.length > 0 ? (
                ubicacionesFiltradas.map((ubicacion) => {
                  const habilitada = estaHabilitada(ubicacion);

                  return (
                    <tr key={ubicacion.id_ubicacion}>
                      <td>{ubicacion.nombre || "—"}</td>
                      <td>{ubicacion.sede || "—"}</td>
                      <td>{ubicacion.edificio || "—"}</td>
                      <td>{ubicacion.piso || "—"}</td>
                      <td>{ubicacion.zona || "—"}</td>
                      <td>{ubicacion.oficina || "—"}</td>
                      <td>
                        <span
                          className={`ubicaciones-estado ${
                            habilitada ? "estado-activo" : "estado-inactivo"
                          }`}
                        >
                          {habilitada ? "Activo" : "Inactivo"}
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
                            disabled={
                              cambiandoEstado !== null &&
                              String(cambiandoEstado) !==
                                String(ubicacion.id_ubicacion)
                            }
                          >
                            {String(cambiandoEstado) ===
                            String(ubicacion.id_ubicacion)
                              ? "Procesando..."
                              : habilitada
                                ? "Deshabilitar"
                                : "Habilitar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="ubicaciones-vacio">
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
