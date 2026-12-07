
import { useState } from "react";
import {
  registrarCategoria,
  actualizarCategoria,
  cambiarEstadoCategoria,
} from "../services/catalogosService";
import "./Categorias.css";

function Categorias({ categorias, setCategorias }) {
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [categoriaActual, setCategoriaActual] = useState(null);
  const [nombreCategoria, setNombreCategoria] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [mensajeGeneral, setMensajeGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [actualizandoEstado, setActualizandoEstado] = useState(null);

  const categoriasFiltradas = categorias.filter((categoria) =>
    categoria.categoria.toLowerCase().includes(busqueda.toLowerCase())
  );

  const estaHabilitada = (categoria) =>
    categoria.habilitado === true || categoria.habilitado === 1;

  const abrirFormulario = (categoria = null) => {
    setCategoriaActual(categoria);
    setNombreCategoria(categoria ? categoria.categoria : "");
    setMensaje("");
    setMensajeGeneral("");
    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    setMostrarFormulario(false);
    setCategoriaActual(null);
    setNombreCategoria("");
    setMensaje("");
  };

  const guardarCategoria = async (e) => {
    e.preventDefault();

    if (guardando) return;

    const nombreLimpio = nombreCategoria.trim();

    if (!nombreLimpio) {
      setMensaje("Escribe el nombre de la categoría.");
      return;
    }

    if (nombreLimpio.length > 50) {
      setMensaje("El nombre no puede superar los 50 caracteres.");
      return;
    }

    const duplicada = categorias.some(
      (categoria) =>
        categoria.categoria.toLowerCase() === nombreLimpio.toLowerCase() &&
        categoria.id_tipo_activo !== categoriaActual?.id_tipo_activo
    );

    if (duplicada) {
      setMensaje("Ya existe una categoría con ese nombre.");
      return;
    }

    try {
      setGuardando(true);
      setMensaje("");

      let respuesta;

      if (categoriaActual) {
        respuesta = await actualizarCategoria(
          categoriaActual.id_tipo_activo,
          nombreLimpio
        );
      } else {
        respuesta = await registrarCategoria(nombreLimpio);
      }

      if (!respuesta?.categoria) {
        throw new Error("El servidor no devolvió la categoría guardada.");
      }

      const categoriaGuardada = respuesta.categoria;

      if (categoriaActual) {
        setCategorias((actuales) =>
          actuales.map((categoria) =>
            categoria.id_tipo_activo === categoriaActual.id_tipo_activo
              ? categoriaGuardada
              : categoria
          )
        );
      } else {
        setCategorias((actuales) => [
          ...actuales,
          categoriaGuardada,
        ]);
      }

      cerrarFormulario();
      setMensajeGeneral("");
    } catch (error) {
      setMensaje(error.message || "No fue posible guardar la categoría.");
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (id) => {
    if (actualizandoEstado !== null) return;

    const categoria = categorias.find(
      (elemento) => elemento.id_tipo_activo === id
    );

    if (!categoria) return;

    const nuevoEstado = !estaHabilitada(categoria);

    try {
      setActualizandoEstado(id);
      setMensajeGeneral("");

      const respuesta = await cambiarEstadoCategoria(id, nuevoEstado);

      if (!respuesta?.categoria) {
        throw new Error("El servidor no devolvió el estado actualizado.");
      }

      setCategorias((actuales) =>
        actuales.map((elemento) =>
          elemento.id_tipo_activo === id
            ? respuesta.categoria
            : elemento
        )
      );
    } catch (error) {
      setMensajeGeneral(
        error.message || "No fue posible cambiar el estado de la categoría."
      );
    } finally {
      setActualizandoEstado(null);
    }
  };

  return (
    <section className="categorias-page">
      <div className="categorias-encabezado">
        <div>
          <h2>Catálogo de categorías</h2>
          <p>Administra los tipos de activos tecnológicos del sistema.</p>
        </div>

        <button
          className="btn-nueva-categoria"
          onClick={() => abrirFormulario()}
          disabled={guardando}
        >
          + Nueva categoría
        </button>
      </div>

      {mensajeGeneral && (
        <p className="mensaje-categoria">{mensajeGeneral}</p>
      )}

      <div className="categorias-resumen">
        <div className="categoria-indicador">
          <span>Total de categorías</span>
          <strong>{categorias.length}</strong>
        </div>

        <div className="categoria-indicador">
          <span>Habilitadas</span>
          <strong>
            {categorias.filter(estaHabilitada).length}
          </strong>
        </div>

        <div className="categoria-indicador">
          <span>Deshabilitadas</span>
          <strong>
            {categorias.filter((categoria) => !estaHabilitada(categoria)).length}
          </strong>
        </div>
      </div>

      <div className="categorias-tabla-contenedor">
        <div className="categorias-busqueda">
          <input
            type="text"
            placeholder="Buscar categoría..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <table className="categorias-tabla">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre de la categoría</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {categoriasFiltradas.length > 0 ? (
              categoriasFiltradas.map((categoria) => {
                const habilitada = estaHabilitada(categoria);

                return (
                  <tr key={categoria.id_tipo_activo}>
                    <td>{categoria.id_tipo_activo}</td>
                    <td>{categoria.categoria}</td>
                    <td>
                      <span
                        className={
                          habilitada
                            ? "estado-categoria habilitada"
                            : "estado-categoria deshabilitada"
                        }
                      >
                        {habilitada ? "Habilitada" : "Deshabilitada"}
                      </span>
                    </td>
                    <td className="acciones-categoria">
                      <button
                        onClick={() => abrirFormulario(categoria)}
                        className="btn-editar-categoria"
                        disabled={actualizandoEstado !== null}
                      >
                        Editar
                      </button>

                      <button
                        onClick={() => cambiarEstado(categoria.id_tipo_activo)}
                        className="btn-estado-categoria"
                        disabled={actualizandoEstado !== null}
                      >
                        {actualizandoEstado === categoria.id_tipo_activo
                          ? "Actualizando..."
                          : habilitada
                            ? "Deshabilitar"
                            : "Habilitar"}
                      </button>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="4" className="sin-categorias">
                  No se encontraron categorías.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {mostrarFormulario && (
        <div className="categorias-modal-fondo">
          <div className="categorias-modal">
            <h2>
              {categoriaActual ? "Editar categoría" : "Nueva categoría"}
            </h2>

            <form onSubmit={guardarCategoria}>
              <label htmlFor="nombreCategoria">
                Nombre de la categoría
              </label>

              <input
                id="nombreCategoria"
                type="text"
                value={nombreCategoria}
                onChange={(e) => {
                  setNombreCategoria(e.target.value);
                  setMensaje("");
                }}
                placeholder="Ej. Tablets"
                maxLength={50}
                autoFocus
                disabled={guardando}
              />

              {mensaje && (
                <p className="mensaje-categoria">{mensaje}</p>
              )}

              <div className="categorias-modal-acciones">
                <button
                  type="button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                >
                  Cancelar
                </button>

                <button type="submit" disabled={guardando}>
                  {guardando ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Categorias;
