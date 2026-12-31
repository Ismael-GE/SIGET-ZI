import { useState } from "react";
import "./ComponentesActivos.css";

import {
  obtenerComponentes,
  registrarComponente,
  actualizarComponente,
  retirarComponente,
} from "../services/componenteService";

// Compatibilidad aprobada con los IDs reales de CAT_TIPO_ACTIVO
// y CAT_TIPO_COMPONENTE. Teclado y Mouse se mantienen en el catálogo,
// pero no se ofrecen como componentes porque se administran como activos.
const COMPONENTES_POR_TIPO_ACTIVO = {
  // LAPTOP
  31: [1, 2, 3, 4, 5, 7, 9, 10, 11, 12],
  // PC
  41: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  // IMAC
  26: [1, 2, 3, 4, 5, 7, 9, 10, 12],
  // IMAC MINI
  27: [1, 2, 3, 4, 5, 7, 8, 9, 10],
  // SERVIDOR
  52: [1, 2, 3, 4, 5, 6, 8, 10],
  // CELULAR y SMARTPHONE
  65: [11, 12],
  85: [11, 12],
  // IPAD y TABLETA
  30: [11, 12],
  56: [11, 12],
};

const obtenerFechaLocal = () => {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, "0");
  const dia = String(hoy.getDate()).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
};

function ComponentesActivos({
  equipos = [],
  componentes = [],
  setComponentes,
  tiposComponentes = [],
}) {
  const formularioInicial = {
    id_activo: "",
    id_tipo_componente: "",
    marca: "",
    modelo: "",
    numero_serie: "",
    capacidad: "",
    fecha_instalacion: obtenerFechaLocal(),
    estado_componente: "Instalado",
    observaciones: "",
  };

  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [formulario, setFormulario] = useState(formularioInicial);
  const [componenteEditando, setComponenteEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const obtenerActivo = (idActivo) => {
    return equipos.find(
      (equipo) =>
        String(equipo.id_activo || equipo.id) === String(idActivo)
    );
  };

  const obtenerTiposPermitidos = (idActivo) => {
    const activo = obtenerActivo(idActivo);
    const idTipoActivo = Number(activo?.id_tipo_activo);
    const idsPermitidos = COMPONENTES_POR_TIPO_ACTIVO[idTipoActivo] || [];

    return tiposComponentes.filter((tipo) =>
      idsPermitidos.includes(Number(tipo.id_tipo_componente))
    );
  };

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => {
      if (name === "id_activo") {
        const idsPermitidos = COMPONENTES_POR_TIPO_ACTIVO[
          Number(obtenerActivo(value)?.id_tipo_activo)
        ] || [];

        const tipoActualSiguePermitido = idsPermitidos.includes(
          Number(anterior.id_tipo_componente)
        );

        return {
          ...anterior,
          id_activo: value,
          id_tipo_componente: tipoActualSiguePermitido
            ? anterior.id_tipo_componente
            : "",
        };
      }

      return {
        ...anterior,
        [name]: value,
      };
    });
  };

  const abrirRegistro = () => {
    setFormulario({
      ...formularioInicial,
      fecha_instalacion: obtenerFechaLocal(),
    });
    setComponenteEditando(null);
    setMostrarFormulario(true);
  };

  const cancelarRegistro = () => {
    setFormulario({
      ...formularioInicial,
      fecha_instalacion: obtenerFechaLocal(),
    });
    setComponenteEditando(null);
    setMostrarFormulario(false);
  };

  const actualizarListado = async () => {
    const datos = await obtenerComponentes();
    setComponentes(datos);
  };

  const guardarComponente = async (e) => {
    e.preventDefault();

    if (
      !formulario.id_activo ||
      !formulario.id_tipo_componente ||
      !formulario.fecha_instalacion ||
      !formulario.estado_componente
    ) {
      alert("Completa los campos obligatorios.");
      return;
    }

    const tiposPermitidos = obtenerTiposPermitidos(formulario.id_activo);
    const tipoPermitido = tiposPermitidos.some(
      (tipo) =>
        Number(tipo.id_tipo_componente) ===
        Number(formulario.id_tipo_componente)
    );

    if (!tipoPermitido) {
      alert(
        "El tipo de componente seleccionado no es compatible con el tipo de activo."
      );
      return;
    }

    if (typeof setComponentes !== "function") {
      alert("No se ha conectado el almacenamiento de componentes.");
      return;
    }

    const datosComponente = {
      id_activo: Number(formulario.id_activo),
      id_tipo_componente: Number(formulario.id_tipo_componente),
      marca: formulario.marca,
      modelo: formulario.modelo,
      numero_serie: formulario.numero_serie,
      capacidad: formulario.capacidad,
      fecha_instalacion: formulario.fecha_instalacion,
      estado_componente: formulario.estado_componente,
      observaciones: formulario.observaciones,
    };

    try {
      setGuardando(true);

      if (componenteEditando !== null) {
        await actualizarComponente(componenteEditando, datosComponente);
        alert("Componente actualizado correctamente.");
      } else {
        await registrarComponente(datosComponente);
        alert("Componente registrado correctamente.");
      }

      await actualizarListado();
      cancelarRegistro();
    } catch (error) {
      alert(error.message || "No fue posible guardar el componente.");
    } finally {
      setGuardando(false);
    }
  };

  const editarComponente = (componente) => {
    if (componente.estado_componente === "Retirado") {
      alert("Este componente ya fue retirado y no se puede modificar.");
      return;
    }

    setFormulario({
      id_activo: String(componente.id_activo || ""),
      id_tipo_componente: String(componente.id_tipo_componente || ""),
      marca: componente.marca || "",
      modelo: componente.modelo || "",
      numero_serie: componente.numero_serie || "",
      capacidad: componente.capacidad || "",
      fecha_instalacion: componente.fecha_instalacion
        ? String(componente.fecha_instalacion).substring(0, 10)
        : "",
      estado_componente: componente.estado_componente || "Instalado",
      observaciones: componente.observaciones || "",
    });

    setComponenteEditando(componente.id_componente_activo);
    setMostrarFormulario(true);
  };

  const manejarRetiroComponente = async (id) => {
    const confirmar = window.confirm(
      "¿Deseas retirar este componente? Su historial se conservará."
    );

    if (!confirmar) return;

    try {
      await retirarComponente(id);
      await actualizarListado();
      alert("Componente retirado correctamente.");
    } catch (error) {
      alert(error.message || "No fue posible retirar el componente.");
    }
  };

  const obtenerNombreActivo = (idActivo) => {
    const activo = obtenerActivo(idActivo);

    return (
      activo?.numero_inventario ||
      activo?.numero_serie ||
      `Activo ${idActivo}`
    );
  };

  const componentesFiltrados = componentes.filter((componente) => {
    const activo = obtenerActivo(componente.id_activo);
    const texto = busqueda.toLowerCase().trim();

    const datos = [
      componente.tipo_componente,
      componente.marca,
      componente.modelo,
      componente.numero_serie,
      componente.capacidad,
      componente.estado_componente,
      componente.observaciones,
      activo?.numero_inventario,
    ];

    return datos.some((dato) =>
      String(dato || "").toLowerCase().includes(texto)
    );
  });

  const tiposPermitidosActuales = obtenerTiposPermitidos(
    formulario.id_activo
  );

  return (
    <div className="componentes-container">
      <div className="componentes-header">
        <div>
          <h1>Componentes de activos</h1>
          <p>
            Administra los componentes asociados a los equipos tecnológicos.
          </p>
        </div>

        <button
          type="button"
          className="componente-btn componente-btn-primary"
          onClick={abrirRegistro}
        >
          + Registrar componente
        </button>
      </div>

      <div className="componentes-filtros">
        <input
          type="text"
          placeholder="Buscar componente o activo..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {mostrarFormulario && (
        <div className="componentes-modal-fondo">
          <form className="componentes-modal" onSubmit={guardarComponente}>
            <div className="componentes-modal-encabezado">
              <div>
                <h2>
                  {componenteEditando !== null
                    ? "Editar componente"
                    : "Registrar componente"}
                </h2>
                <p>
                  Completa la información del componente tecnológico.
                </p>
              </div>

              <button
                type="button"
                className="componentes-modal-cerrar"
                onClick={cancelarRegistro}
                aria-label="Cerrar ventana"
                disabled={guardando}
              >
                ×
              </button>
            </div>

            <div className="componentes-modal-contenido">
              <div className="componentes-formulario-grid">
                <div className="componente-campo">
                  <label htmlFor="id_activo">Activo relacionado *</label>
                  <select
                    id="id_activo"
                    name="id_activo"
                    value={formulario.id_activo}
                    onChange={manejarCambio}
                    required
                  >
                    <option value="">Selecciona un activo</option>

                    {equipos.map((equipo) => {
                      const id = equipo.id_activo || equipo.id;

                      return (
                        <option key={id} value={id}>
                          {equipo.numero_inventario ||
                            equipo.numero_serie ||
                            `Activo ${id}`}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="componente-campo">
                  <label htmlFor="id_tipo_componente">
                    Tipo de componente *
                  </label>

                  <select
                    id="id_tipo_componente"
                    name="id_tipo_componente"
                    value={formulario.id_tipo_componente}
                    onChange={manejarCambio}
                    required
                    disabled={!formulario.id_activo}
                  >
                    <option value="">
                      {!formulario.id_activo
                        ? "Primero selecciona un activo"
                        : tiposPermitidosActuales.length > 0
                          ? "Selecciona un tipo"
                          : "Este activo no admite componentes"}
                    </option>

                    {tiposPermitidosActuales.map((tipo) => (
                      <option
                        key={tipo.id_tipo_componente}
                        value={tipo.id_tipo_componente}
                      >
                        {tipo.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="componente-campo">
                  <label htmlFor="marca">Marca</label>
                  <input
                    id="marca"
                    name="marca"
                    value={formulario.marca}
                    onChange={manejarCambio}
                    maxLength="100"
                  />
                </div>

                <div className="componente-campo">
                  <label htmlFor="modelo">Modelo</label>
                  <input
                    id="modelo"
                    name="modelo"
                    value={formulario.modelo}
                    onChange={manejarCambio}
                    maxLength="100"
                  />
                </div>

                <div className="componente-campo">
                  <label htmlFor="numero_serie">Número de serie</label>
                  <input
                    id="numero_serie"
                    name="numero_serie"
                    value={formulario.numero_serie}
                    onChange={manejarCambio}
                    maxLength="100"
                  />
                </div>

                <div className="componente-campo">
                  <label htmlFor="capacidad">Capacidad</label>
                  <input
                    id="capacidad"
                    name="capacidad"
                    value={formulario.capacidad}
                    onChange={manejarCambio}
                    placeholder="Ej. 16 GB, 1 TB"
                    maxLength="100"
                  />
                </div>

                <div className="componente-campo">
                  <label htmlFor="fecha_instalacion">
                    Fecha de instalación *
                  </label>
                  <input
                    type="date"
                    id="fecha_instalacion"
                    name="fecha_instalacion"
                    value={formulario.fecha_instalacion}
                    onChange={manejarCambio}
                    required
                  />
                </div>

                <div className="componente-campo">
                  <label htmlFor="estado_componente">
                    Estado del componente *
                  </label>

                  <select
                    id="estado_componente"
                    name="estado_componente"
                    value={formulario.estado_componente}
                    onChange={manejarCambio}
                    required
                  >
                    <option value="Instalado">Instalado</option>
                    <option value="En reparación">En reparación</option>
                    <option value="En mantenimiento">En mantenimiento</option>
                    <option value="Disponible">Disponible</option>
                  </select>
                </div>

                <div className="componente-campo componente-campo-completo">
                  <label htmlFor="observaciones">Observaciones</label>
                  <textarea
                    id="observaciones"
                    name="observaciones"
                    value={formulario.observaciones}
                    onChange={manejarCambio}
                    placeholder="Observaciones del componente"
                    rows="4"
                    maxLength="1000"
                  />
                </div>
              </div>
            </div>

            <div className="componentes-modal-acciones">
              <button
                type="button"
                className="componente-btn componente-btn-secondary"
                onClick={cancelarRegistro}
                disabled={guardando}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="componente-btn componente-btn-primary"
                disabled={
                  guardando ||
                  !formulario.id_activo ||
                  tiposPermitidosActuales.length === 0
                }
              >
                {guardando
                  ? "Guardando..."
                  : componenteEditando !== null
                    ? "Guardar cambios"
                    : "Guardar componente"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="componentes-tabla-contenedor">
        <table className="componentes-tabla">
          <thead>
            <tr>
              <th>Activo</th>
              <th>Componente</th>
              <th>Marca</th>
              <th>Modelo</th>
              <th>Serie</th>
              <th>Capacidad</th>
              <th>Instalación</th>
              <th>Retiro</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {componentesFiltrados.length > 0 ? (
              componentesFiltrados.map((componente) => (
                <tr key={componente.id_componente_activo}>
                  <td>{obtenerNombreActivo(componente.id_activo)}</td>
                  <td>{componente.tipo_componente || "—"}</td>
                  <td>{componente.marca || "—"}</td>
                  <td>{componente.modelo || "—"}</td>
                  <td>{componente.numero_serie || "—"}</td>
                  <td>{componente.capacidad || "—"}</td>
                  <td>
                    {componente.fecha_instalacion
                      ? String(componente.fecha_instalacion).substring(0, 10)
                      : "—"}
                  </td>
                  <td>
                    {componente.fecha_retiro
                      ? String(componente.fecha_retiro).substring(0, 10)
                      : "—"}
                  </td>
                  <td>{componente.estado_componente || "—"}</td>
                  <td>
                    <div className="componentes-acciones-tabla">
                      <button
                        type="button"
                        onClick={() => editarComponente(componente)}
                        disabled={componente.estado_componente === "Retirado"}
                      >
                        {componente.estado_componente === "Retirado"
                          ? "No editable"
                          : "Editar"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          manejarRetiroComponente(
                            componente.id_componente_activo
                          )
                        }
                        disabled={componente.estado_componente === "Retirado"}
                      >
                        {componente.estado_componente === "Retirado"
                          ? "Retirado"
                          : "Retirar"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="10" className="tabla-vacia">
                  {busqueda
                    ? "No se encontraron componentes."
                    : "Todavía no hay componentes registrados."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ComponentesActivos;
