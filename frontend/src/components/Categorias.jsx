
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

  const listaCategorias = Array.isArray(categorias) ? categorias : [];

  const estaHabilitada = (categoria) =>
    categoria.habilitado === true || categoria.habilitado === 1;

  const categoriasFiltradas = listaCategorias
    .filter((categoria) =>
      (categoria.categoria || "")
        .toLowerCase()
        .includes(busqueda.trim().toLowerCase())
    )
    .sort((a, b) =>
      (a.categoria || "").localeCompare(b.categoria || "", "es", {
        sensitivity: "base",
      })
    );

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

    const duplicada = listaCategorias.some(
      (categoria) =>
        (categoria.categoria || "").toLowerCase() ===
          nombreLimpio.toLowerCase() &&
        categoria.id_tipo_activo !== categoriaActual?.id_tipo_activo
    );

    if (duplicada) {
      setMensaje("Ya existe una categoría con ese nombre.");
      return;
    }

    try {
      setGuardando(true);
      setMensaje("");

      const respuesta = categoriaActual
        ? await actualizarCategoria(
            categoriaActual.id_tipo_activo,
            nombreLimpio
          )
        : await registrarCategoria(nombreLimpio);

      if (!respuesta?.categoria) {
        throw new Error("El servidor no devolvió la categoría guardada.");
      }

      const categoriaGuardada = respuesta.categoria;

      setCategorias((actuales) => {
        const lista = Array.isArray(actuales) ? actuales : [];

        if (categoriaActual) {
          return lista.map((categoria) =>
            categoria.id_tipo_activo === categoriaActual.id_tipo_activo
              ? categoriaGuardada
              : categoria
          );
        }

        return [...lista, categoriaGuardada];
      });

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

    const categoria = listaCategorias.find(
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
          elemento.id_tipo_activo === id ? respuesta.categoria : elemento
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
          <strong>{listaCategorias.length}</strong>
        </div>

        <div className="categoria-indicador">
          <span>Habilitadas</span>
          <strong>{listaCategorias.filter(estaHabilitada).length}</strong>
        </div>

        <div className="categoria-indicador">
          <span>Deshabilitadas</span>
          <strong>
            {listaCategorias.filter((categoria) => !estaHabilitada(categoria)).length}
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
            aria-label="Buscar categoría"
          />
        </div>

        <table className="categorias-tabla">
          <thead>
            <tr>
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
                        disabled={actualizandoEstado !== null || guardando}
                      >
                        Editar
                      </button>

                      <button
                        onClick={() => cambiarEstado(categoria.id_tipo_activo)}
                        className="btn-estado-categoria"
                        disabled={actualizandoEstado !== null || guardando}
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
                <td colSpan="3" className="sin-categorias">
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
