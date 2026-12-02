
import { useState } from "react";
import "./Proveedores.css";
import {
  registrarProveedor,
  actualizarProveedor,
  cambiarEstadoProveedor,
} from "../services/proveedoresService";

function Proveedores({ proveedores = [], setProveedores }) {
  const formularioInicial = {
    razon_social: "",
    rfc: "",
    contacto: "",
    telefono: "",
    correo: "",
    direccion: "",
    estado_proveedor: "Activo",
  };

  const [formulario, setFormulario] = useState(formularioInicial);
  const [busqueda, setBusqueda] = useState("");
  const [modoEdicion, setModoEdicion] = useState(false);
  const [proveedorEditando, setProveedorEditando] = useState(null);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const limpiarFormulario = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setProveedorEditando(null);
    setMostrarFormulario(false);
  };

  // Registrar o actualizar proveedor en SQL Server
  const guardarProveedor = async (e) => {
    e.preventDefault();

    if (!formulario.razon_social.trim() || !formulario.rfc.trim()) {
      alert("La razón social y el RFC son obligatorios.");
      return;
    }

    try {
      const datosProveedor = {
        razon_social: formulario.razon_social.trim(),
        rfc: formulario.rfc.trim() || null,
        contacto: formulario.contacto.trim() || null,
        telefono: formulario.telefono.trim() || null,
        correo: formulario.correo.trim() || null,
        direccion: formulario.direccion.trim() || null,
      };

      if (modoEdicion) {
        await actualizarProveedor(proveedorEditando, datosProveedor);

        setProveedores((anteriores) =>
          anteriores.map((proveedor) =>
            String(proveedor.id_proveedor) === String(proveedorEditando)
              ? {
                  ...proveedor,
                  ...datosProveedor,
                }
              : proveedor
          )
        );

        alert("Proveedor actualizado correctamente en SQL Server.");
      } else {
        const respuesta = await registrarProveedor(datosProveedor);

        if (!respuesta.id_proveedor) {
          throw new Error("El servidor no devolvió el ID del proveedor.");
        }

        const nuevoProveedor = {
          ...datosProveedor,
          id_proveedor: respuesta.id_proveedor,
          estado_proveedor: "Activo",
        };

        setProveedores((anteriores) => [
          ...anteriores,
          nuevoProveedor,
        ]);

        alert("Proveedor registrado correctamente en SQL Server.");
      }

      limpiarFormulario();
    } catch (error) {
      console.error("Error al guardar proveedor:", error);
      alert(error.message || "No fue posible guardar el proveedor.");
    }
  };

  // Preparar edición de proveedor
  const editarProveedor = (proveedor) => {
    setFormulario({
      razon_social: proveedor.razon_social || "",
      rfc: proveedor.rfc || "",
      contacto: proveedor.contacto || "",
      telefono: proveedor.telefono || "",
      correo: proveedor.correo || "",
      direccion: proveedor.direccion || "",
      estado_proveedor: proveedor.estado_proveedor || "Activo",
    });

    setProveedorEditando(proveedor.id_proveedor);
    setModoEdicion(true);
    setMostrarFormulario(true);
  };

  // Eliminación temporal de la lista.
  // Posteriormente se conectará con la baja lógica en SQL Server.
  // Activar o desactivar proveedor en SQL Server
const eliminarProveedor = async (proveedor) => {
  const nuevoEstado =
    proveedor.estado_proveedor === "Activo" ? "Inactivo" : "Activo";

  const confirmar = window.confirm(
    `¿Deseas cambiar el estado de este proveedor a ${nuevoEstado}?`
  );

  if (!confirmar) return;

  try {
    await cambiarEstadoProveedor(
      proveedor.id_proveedor,
      nuevoEstado
    );

    setProveedores((anteriores) =>
      anteriores.map((elemento) =>
        String(elemento.id_proveedor) ===
        String(proveedor.id_proveedor)
          ? {
              ...elemento,
              estado_proveedor: nuevoEstado,
            }
          : elemento
      )
    );

    alert(`Proveedor cambiado a ${nuevoEstado} correctamente.`);
  } catch (error) {
    console.error("Error al cambiar estado:", error);
    alert(error.message || "No fue posible cambiar el estado.");
  }
};

  // Filtrar proveedores
  const proveedoresFiltrados = proveedores.filter((proveedor) =>
    [
      proveedor.razon_social,
      proveedor.rfc,
      proveedor.contacto,
      proveedor.correo,
    ]
      .join(" ")
      .toLowerCase()
      .includes(busqueda.toLowerCase())
  );

  // Abrir formulario para nuevo proveedor
  const abrirNuevoProveedor = () => {
    setFormulario(formularioInicial);
    setModoEdicion(false);
    setProveedorEditando(null);
    setMostrarFormulario(true);
  };

  return (
    <section className="proveedores-container">
      {/* ENCABEZADO */}
      <div className="proveedores-header">
        <div>
          <h2>Proveedores</h2>
          <p>
            Administración de proveedores de tecnología y servicios.
          </p>
        </div>

        <button
          type="button"
          className="proveedores-btn-principal"
          onClick={abrirNuevoProveedor}
        >
          <span>+</span> Nuevo proveedor
        </button>
      </div>

      {/* RESUMEN */}
      <div className="proveedores-resumen">
        <article>
          <div className="proveedores-resumen-icono total">▤</div>
          <div>
            <h3>{proveedores.length}</h3>
            <p>Total de proveedores</p>
          </div>
        </article>

        <article>
          <div className="proveedores-resumen-icono activo">✓</div>
          <div>
            <h3>
              {
                proveedores.filter(
                  (proveedor) => proveedor.estado_proveedor === "Activo"
                ).length
              }
            </h3>
            <p>Proveedores activos</p>
          </div>
        </article>

        <article>
          <div className="proveedores-resumen-icono inactivo">−</div>
          <div>
            <h3>
              {
                proveedores.filter(
                  (proveedor) => proveedor.estado_proveedor === "Inactivo"
                ).length
              }
            </h3>
            <p>Proveedores inactivos</p>
          </div>
        </article>
      </div>

      {/* MODAL DE REGISTRO Y EDICIÓN */}
      {mostrarFormulario && (
        <div
          className="proveedores-modal-overlay"
          onClick={limpiarFormulario}
        >
          <div
            className="proveedores-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="proveedores-modal-header">
              <div>
                <span className="proveedores-modal-etiqueta">
                  {modoEdicion ? "ACTUALIZACIÓN" : "NUEVO REGISTRO"}
                </span>

                <h3>
                  {modoEdicion ? "Editar proveedor" : "Registrar proveedor"}
                </h3>

                <p>
                  {modoEdicion
                    ? "Modifica los datos del proveedor seleccionado."
                    : "Completa la información general y de contacto del proveedor."}
                </p>
              </div>

              <button
                type="button"
                className="proveedores-modal-cerrar"
                onClick={limpiarFormulario}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form
              className="proveedores-formulario"
              onSubmit={guardarProveedor}
            >
              <div className="proveedores-grid">
                <div className="proveedor-campo">
                  <label htmlFor="razon-social">
                    Razón social <span>*</span>
                  </label>

                  <input
                    id="razon-social"
                    type="text"
                    name="razon_social"
                    value={formulario.razon_social}
                    onChange={manejarCambio}
                    placeholder="Nombre o razón social"
                    required
                  />
                </div>

                <div className="proveedor-campo">
                  <label htmlFor="rfc-proveedor">
                    RFC <span>*</span>
                  </label>

                  <input
                    id="rfc-proveedor"
                    type="text"
                    name="rfc"
                    value={formulario.rfc}
                    onChange={manejarCambio}
                    placeholder="RFC del proveedor"
                    required
                  />
                </div>

                <div className="proveedor-campo">
                  <label htmlFor="contacto-proveedor">Contacto</label>

                  <input
                    id="contacto-proveedor"
                    type="text"
                    name="contacto"
                    value={formulario.contacto}
                    onChange={manejarCambio}
                    placeholder="Nombre de la persona de contacto"
                  />
                </div>

                <div className="proveedor-campo">
                  <label htmlFor="telefono-proveedor">Teléfono</label>

                  <input
                    id="telefono-proveedor"
                    type="tel"
                    name="telefono"
                    value={formulario.telefono}
                    onChange={manejarCambio}
                    placeholder="Número telefónico"
                  />
                </div>

                <div className="proveedor-campo">
                  <label htmlFor="correo-proveedor">
                    Correo electrónico
                  </label>

                  <input
                    id="correo-proveedor"
                    type="email"
                    name="correo"
                    value={formulario.correo}
                    onChange={manejarCambio}
                    placeholder="correo@empresa.com"
                  />
                </div>

                <div className="proveedor-campo">
                  <label htmlFor="estado-proveedor">
                    Estado del proveedor
                  </label>

                  <select
                    id="estado-proveedor"
                    name="estado_proveedor"
                    value={formulario.estado_proveedor}
                    onChange={manejarCambio}
                  >
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>

                <div className="proveedor-campo proveedor-campo-completo">
                  <label htmlFor="direccion-proveedor">Dirección</label>

                  <textarea
                    id="direccion-proveedor"
                    name="direccion"
                    value={formulario.direccion}
                    onChange={manejarCambio}
                    placeholder="Dirección completa del proveedor..."
                    rows="3"
                  />
                </div>
              </div>

              <div className="proveedores-modal-footer">
                <p><span>*</span> Campos obligatorios</p>

                <div className="proveedores-acciones">
                  <button
                    type="button"
                    className="proveedores-btn-secundario"
                    onClick={limpiarFormulario}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="proveedores-btn-principal"
                  >
                    {modoEdicion ? "Guardar cambios" : "Registrar proveedor"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BÚSQUEDA */}
      <div className="proveedores-busqueda">
        <span className="proveedores-busqueda-icono">⌕</span>

        <input
          type="text"
          placeholder="Buscar por razón social, RFC, contacto o correo..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        {busqueda && (
          <button
            type="button"
            className="proveedores-limpiar-busqueda"
            onClick={() => setBusqueda("")}
            aria-label="Limpiar búsqueda"
          >
            ×
          </button>
        )}
      </div>

      {/* TABLA */}
      <div className="proveedores-tabla-contenedor">
        <div className="proveedores-tabla-header">
          <div>
            <h3>Directorio de proveedores</h3>
            <p>Consulta y administra la información de tus proveedores.</p>
          </div>

          <span className="proveedores-contador">
            {proveedoresFiltrados.length} registros
          </span>
        </div>

        <div className="proveedores-tabla-scroll">
          <table className="proveedores-tabla">
            <thead>
              <tr>
                <th>Razón social</th>
                <th>RFC</th>
                <th>Contacto</th>
                <th>Teléfono</th>
                <th>Correo</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {proveedoresFiltrados.length > 0 ? (
                proveedoresFiltrados.map((proveedor) => (
                  <tr key={proveedor.id_proveedor}>
                    <td className="proveedor-razon-social">
                      {proveedor.razon_social}
                    </td>

                    <td>{proveedor.rfc}</td>
                    <td>{proveedor.contacto || "—"}</td>
                    <td>{proveedor.telefono || "—"}</td>
                    <td>{proveedor.correo || "—"}</td>

                    <td>
                      <span
                        className={
                          proveedor.estado_proveedor === "Activo"
                            ? "proveedor-estado activo"
                            : "proveedor-estado inactivo"
                        }
                      >
                        {proveedor.estado_proveedor}
                      </span>
                    </td>

                    <td>
                      <div className="proveedor-acciones-tabla">
                        <button
                          type="button"
                          className="proveedor-btn-editar"
                          onClick={() => editarProveedor(proveedor)}
                        >
                          Editar
                        </button>
                        <button
                          type="button"className="proveedor-btn-eliminar"onClick={() => eliminarProveedor(proveedor)}>
                          {proveedor.estado_proveedor === "Activo"
                          ? "Desactivar"
                          : "Activar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="proveedores-vacio">
                    <div className="proveedores-vacio-icono">▤</div>
                    <strong>
                      {busqueda
                        ? "No se encontraron coincidencias"
                        : "No hay proveedores registrados"}
                    </strong>
                    <p>
                      {busqueda
                        ? "Intenta con otro nombre, RFC o dato de contacto."
                        : "Los proveedores que registres aparecerán en esta tabla."}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="proveedores-total">
        Mostrando {proveedoresFiltrados.length} de {proveedores.length} proveedores
      </p>
    </section>
  );
}

export default Proveedores;
