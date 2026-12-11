
import { useState } from "react";
import "./Garantias.css";

import {
  registrarGarantia,
  actualizarGarantia,
} from "../services/garantiasService";

function Garantias({
  equipos = [],
  proveedores = [],
  garantias = [],
  setGarantias,
}) {
  const formularioInicial = {
    id_activo: "",
    id_proveedor: "",
    fecha_inicio: "",
    fecha_vencimiento: "",
    numero_garantia: "",
    numero_factura: "",
    cobertura: "",
    exclusiones: "",
    observaciones: "",
  };

  const [formulario, setFormulario] = useState(formularioInicial);
  const [busqueda, setBusqueda] = useState("");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [garantiaEditando, setGarantiaEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);

  // ==========================================
  // FUNCIONES AUXILIARES
  // ==========================================

  const obtenerIdActivo = (equipo) =>
    equipo.id_activo ?? equipo.id;

  const normalizarFecha = (fecha) => {
    if (!fecha) return "";

    return String(fecha).slice(0, 10);
  };

  const formatearFecha = (fecha) => {
    const fechaNormalizada = normalizarFecha(fecha);

    if (!fechaNormalizada) return "—";

    const [anio, mes, dia] = fechaNormalizada.split("-");

    return `${dia}/${mes}/${anio}`;
  };

  const obtenerActivo = (idActivo) =>
    equipos.find(
      (equipo) =>
        String(obtenerIdActivo(equipo)) === String(idActivo)
    );

  const obtenerProveedor = (idProveedor) =>
    proveedores.find(
      (proveedor) =>
        String(proveedor.id_proveedor) === String(idProveedor)
    );

  const obtenerNombreActivo = (garantia) => {
    const activo = obtenerActivo(garantia.id_activo);

    if (!activo) {
      return garantia.numero_inventario || "Activo no encontrado";
    }

    return [
      activo.numero_inventario,
      activo.marca,
      activo.modelo,
    ]
      .filter(Boolean)
      .join(" - ");
  };

  const obtenerNombreProveedor = (garantia) => {
    const proveedor = obtenerProveedor(garantia.id_proveedor);

    return (
      proveedor?.razon_social ||
      garantia.proveedor ||
      "Proveedor no encontrado"
    );
  };

  // ==========================================
  // ESTADO DE GARANTÍAS
  // ==========================================

  const obtenerEstadoGarantia = (fechaVencimiento) => {
    const fecha = normalizarFecha(fechaVencimiento);

    if (!fecha) return "Sin fecha";

    const [anio, mes, dia] = fecha.split("-").map(Number);

    const vencimiento = Date.UTC(anio, mes - 1, dia);

    const hoy = new Date();

    const fechaHoy = Date.UTC(
      hoy.getFullYear(),
      hoy.getMonth(),
      hoy.getDate()
    );

    const diasRestantes = Math.round(
      (vencimiento - fechaHoy) / 86400000
    );

    if (diasRestantes < 0) return "Vencida";

    if (diasRestantes === 0) return "Vence hoy";

    if (diasRestantes <= 30) return "Próxima a vencer";

    return "Vigente";
  };

  // ==========================================
  // FORMULARIO
  // ==========================================

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const cerrarFormulario = () => {
    if (guardando) return;

    setFormulario(formularioInicial);
    setGarantiaEditando(null);
    setMostrarFormulario(false);
  };

  const abrirFormulario = () => {
    setFormulario(formularioInicial);
    setGarantiaEditando(null);
    setMostrarFormulario(true);
  };

  const abrirEdicion = (garantia) => {
    setGarantiaEditando(garantia.id_garantia);

    setFormulario({
      id_activo: String(garantia.id_activo ?? ""),
      id_proveedor: String(garantia.id_proveedor ?? ""),
      fecha_inicio: normalizarFecha(garantia.fecha_inicio),
      fecha_vencimiento: normalizarFecha(
        garantia.fecha_vencimiento
      ),
      numero_garantia: garantia.numero_garantia || "",
      numero_factura: garantia.numero_factura || "",
      cobertura: garantia.cobertura || "",
      exclusiones: garantia.exclusiones || "",
      observaciones: garantia.observaciones || "",
    });

    setMostrarFormulario(true);
  };

  // ==========================================
  // VALIDAR FORMULARIO
  // ==========================================

  const validarFormulario = () => {
    if (
      !formulario.id_activo ||
      !formulario.id_proveedor ||
      !formulario.fecha_inicio ||
      !formulario.fecha_vencimiento
    ) {
      alert("Completa todos los campos obligatorios.");
      return false;
    }

    if (
      formulario.fecha_vencimiento <
      formulario.fecha_inicio
    ) {
      alert(
        "La fecha de vencimiento no puede ser anterior a la fecha de inicio."
      );
      return false;
    }

    const campos = [
      [formulario.numero_garantia, 100, "Número de garantía"],
      [formulario.numero_factura, 100, "Número de factura"],
      [formulario.cobertura, 1000, "Cobertura"],
      [formulario.exclusiones, 1000, "Exclusiones"],
      [formulario.observaciones, 1000, "Observaciones"],
    ];

    for (const [valor, limite, nombre] of campos) {
      if (valor.length > limite) {
        alert(`${nombre} no puede superar ${limite} caracteres.`);
        return false;
      }
    }

    return true;
  };

  // ==========================================
  // REGISTRAR Y ACTUALIZAR
  // ==========================================

  const guardarGarantia = async (e) => {
    e.preventDefault();

    if (guardando || !validarFormulario()) return;

    if (typeof setGarantias !== "function") {
      alert("No se encuentra disponible la actualización de garantías.");
      return;
    }

    setGuardando(true);

    try {
      const datosGarantia = {
        ...formulario,
        id_activo: Number(formulario.id_activo),
        id_proveedor: Number(formulario.id_proveedor),
      };

      if (garantiaEditando !== null) {
        await actualizarGarantia(
          garantiaEditando,
          datosGarantia
        );

        setGarantias((anteriores) =>
          anteriores.map((garantia) =>
            String(garantia.id_garantia) ===
            String(garantiaEditando)
              ? {
                  ...garantia,
                  ...datosGarantia,
                  proveedor: obtenerProveedor(
                    datosGarantia.id_proveedor
                  )?.razon_social,
                  numero_inventario: obtenerActivo(
                    datosGarantia.id_activo
                  )?.numero_inventario,
                }
              : garantia
          )
        );

        alert("Garantía actualizada correctamente.");
      } else {
        const respuesta = await registrarGarantia(datosGarantia);

        const nuevaGarantia = {
          ...datosGarantia,
          id_garantia: respuesta.id_garantia,
          proveedor: obtenerProveedor(
            datosGarantia.id_proveedor
          )?.razon_social,
          numero_inventario: obtenerActivo(
            datosGarantia.id_activo
          )?.numero_inventario,
        };

        setGarantias((anteriores) => [
          ...anteriores,
          nuevaGarantia,
        ]);

        alert("Garantía registrada correctamente.");
      }

      setFormulario(formularioInicial);
      setGarantiaEditando(null);
      setMostrarFormulario(false);

    } catch (error) {
      console.error("Error al guardar garantía:", error);

      alert(
        error.message ||
        "No fue posible guardar la garantía."
      );
    } finally {
      setGuardando(false);
    }
  };

  // ==========================================
  // BÚSQUEDA Y FILTROS
  // ==========================================

  const garantiasFiltradas = garantias.filter((garantia) => {
    const texto = [
      obtenerNombreActivo(garantia),
      obtenerNombreProveedor(garantia),
      garantia.numero_inventario,
      garantia.numero_serie,
      garantia.marca,
      garantia.modelo,
      garantia.numero_garantia,
      garantia.numero_factura,
      garantia.cobertura,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return texto.includes(busqueda.trim().toLowerCase());
  });

  // ==========================================
  // INDICADORES
  // ==========================================

  const totalGarantias = garantias.length;

  const garantiasVencidas = garantias.filter(
    (garantia) =>
      obtenerEstadoGarantia(garantia.fecha_vencimiento) === "Vencida"
  ).length;

  const garantiasProximas = garantias.filter(
    (garantia) =>
      obtenerEstadoGarantia(garantia.fecha_vencimiento) ===
      "Próxima a vencer"
  ).length;

  const garantiasVigentes = garantias.filter(
    (garantia) =>
      obtenerEstadoGarantia(garantia.fecha_vencimiento) === "Vigente"
  ).length;

  const garantiasVencenHoy = garantias.filter(
    (garantia) =>
      obtenerEstadoGarantia(garantia.fecha_vencimiento) === "Vence hoy"
  ).length;

  // ==========================================
  // RENDERIZADO
  // ==========================================

  return (
    <section className="garantias-container">

      {/* ENCABEZADO */}
      <div className="garantias-header">
        <div>
          <h2>Garantías</h2>
          <p>
            Administración de garantías de los activos tecnológicos.
          </p>
        </div>

        <button
          type="button"
          className="garantias-btn-principal"
          onClick={abrirFormulario}
        >
          <span>+</span> Nueva garantía
        </button>
      </div>

      {/* INDICADORES */}
      <div className="garantias-indicadores">

        <article>
          <div className="garantias-indicador-icono total">▤</div>
          <div>
            <h3>{totalGarantias}</h3>
            <p>Total de garantías</p>
          </div>
        </article>

        <article>
          <div className="garantias-indicador-icono vigente">✓</div>
          <div>
            <h3>{garantiasVigentes}</h3>
            <p>Vigentes</p>
          </div>
        </article>

        <article>
          <div className="garantias-indicador-icono proxima">◷</div>
          <div>
            <h3>{garantiasProximas}</h3>
            <p>Próximas a vencer</p>
          </div>
        </article>

        <article>
          <div className="garantias-indicador-icono vencida">!</div>
          <div>
            <h3>{garantiasVencidas}</h3>
            <p>Vencidas</p>
          </div>
        </article>

      </div>

      {garantiasVencenHoy > 0 && (
        <div className="garantias-aviso">
          Hay {garantiasVencenHoy} garantía(s) que vencen hoy.
        </div>
      )}

      {/* MODAL */}
      {mostrarFormulario && (
        <div
          className="garantias-modal-overlay"
          onClick={cerrarFormulario}
        >
          <div
            className="garantias-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="garantias-modal-header">
              <div>
                <span className="garantias-modal-etiqueta">
                  {garantiaEditando !== null
                    ? "MODIFICAR REGISTRO"
                    : "NUEVO REGISTRO"}
                </span>

                <h3>
                  {garantiaEditando !== null
                    ? "Editar garantía"
                    : "Registrar garantía"}
                </h3>

                <p>
                  Completa la información de cobertura y vigencia del activo.
                </p>
              </div>

              <button
                type="button"
                className="garantias-modal-cerrar"
                onClick={cerrarFormulario}
                disabled={guardando}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form
              className="garantias-formulario"
              onSubmit={guardarGarantia}
            >

              <div className="garantias-formulario-grid">

                {/* ACTIVO */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-activo">
                    Activo tecnológico <span>*</span>
                  </label>

                  <select
                    id="garantia-activo"
                    name="id_activo"
                    value={formulario.id_activo}
                    onChange={manejarCambio}
                    required
                  >
                    <option value="">Selecciona un activo</option>

                    {equipos.map((equipo) => {
                      const idActivo = obtenerIdActivo(equipo);

                      return (
                        <option
                          key={idActivo}
                          value={idActivo}
                        >
                          {equipo.numero_inventario} -{" "}
                          {equipo.marca || ""}{" "}
                          {equipo.modelo || ""}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* PROVEEDOR */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-proveedor">
                    Proveedor <span>*</span>
                  </label>

                  <select
                    id="garantia-proveedor"
                    name="id_proveedor"
                    value={formulario.id_proveedor}
                    onChange={manejarCambio}
                    required
                  >
                    <option value="">Selecciona un proveedor</option>

                    {proveedores
                      .filter((proveedor) =>
                        String(proveedor.estado_proveedor)
                          .toLowerCase()
                          .trim() === "activo"
                      )
                      .map((proveedor) => (
                        <option
                          key={proveedor.id_proveedor}
                          value={proveedor.id_proveedor}
                        >
                          {proveedor.razon_social}
                        </option>
                      ))}
                  </select>
                </div>

                {/* FECHAS */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-inicio">
                    Fecha de inicio <span>*</span>
                  </label>

                  <input
                    id="garantia-inicio"
                    type="date"
                    name="fecha_inicio"
                    value={formulario.fecha_inicio}
                    onChange={manejarCambio}
                    required
                  />
                </div>

                <div className="garantias-campo">
                  <label htmlFor="garantia-vencimiento">
                    Fecha de vencimiento <span>*</span>
                  </label>

                  <input
                    id="garantia-vencimiento"
                    type="date"
                    name="fecha_vencimiento"
                    value={formulario.fecha_vencimiento}
                    onChange={manejarCambio}
                    required
                  />
                </div>

                {/* NÚMEROS */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-numero">
                    Número de garantía
                  </label>

                  <input
                    id="garantia-numero"
                    type="text"
                    name="numero_garantia"
                    maxLength={100}
                    value={formulario.numero_garantia}
                    onChange={manejarCambio}
                    placeholder="Número de garantía"
                  />
                </div>

                <div className="garantias-campo">
                  <label htmlFor="garantia-factura">
                    Número de factura
                  </label>

                  <input
                    id="garantia-factura"
                    type="text"
                    name="numero_factura"
                    maxLength={100}
                    value={formulario.numero_factura}
                    onChange={manejarCambio}
                    placeholder="Número de factura"
                  />
                </div>

                {/* COBERTURA */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-cobertura">
                    Cobertura
                  </label>

                  <textarea
                    id="garantia-cobertura"
                    name="cobertura"
                    maxLength={1000}
                    value={formulario.cobertura}
                    onChange={manejarCambio}
                    placeholder="Describe qué cubre la garantía..."
                    rows="3"
                  />
                </div>

                {/* EXCLUSIONES */}
                <div className="garantias-campo">
                  <label htmlFor="garantia-exclusiones">
                    Exclusiones
                  </label>

                  <textarea
                    id="garantia-exclusiones"
                    name="exclusiones"
                    maxLength={1000}
                    value={formulario.exclusiones}
                    onChange={manejarCambio}
                    placeholder="Describe las exclusiones..."
                    rows="3"
                  />
                </div>

                {/* OBSERVACIONES */}
                <div className="garantias-campo garantias-campo-completo">
                  <label htmlFor="garantia-observaciones">
                    Observaciones
                  </label>

                  <textarea
                    id="garantia-observaciones"
                    name="observaciones"
                    maxLength={1000}
                    value={formulario.observaciones}
                    onChange={manejarCambio}
                    placeholder="Información adicional..."
                    rows="3"
                  />
                </div>

              </div>

              {/* PIE DEL FORMULARIO */}
              <div className="garantias-modal-footer">
                <p><span>*</span> Campos obligatorios</p>

                <div className="garantias-acciones">
                  <button
                    type="button"
                    className="garantias-btn-secundario"
                    onClick={cerrarFormulario}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="garantias-btn-principal"
                    disabled={guardando}
                  >
                    {guardando
                      ? "Guardando..."
                      : garantiaEditando !== null
                        ? "Guardar cambios"
                        : "Registrar garantía"}
                  </button>
                </div>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* BÚSQUEDA */}
      <div className="garantias-busqueda">
        <span className="garantias-busqueda-icono">⌕</span>

        <input
          type="text"
          placeholder="Buscar por activo, proveedor, garantía o factura..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        {busqueda && (
          <button
            type="button"
            className="garantias-limpiar-busqueda"
            onClick={() => setBusqueda("")}
            aria-label="Limpiar búsqueda"
          >
            ×
          </button>
        )}
      </div>

      {/* TABLA */}
      <div className="garantias-tabla-contenedor">

        <div className="garantias-tabla-header">
          <div>
            <h3>Garantías registradas</h3>
            <p>
              Consulta las garantías asociadas a tus activos tecnológicos.
            </p>
          </div>

          <span className="garantias-contador">
            {garantiasFiltradas.length} registros
          </span>
        </div>

        <div className="garantias-tabla-scroll">
          <table className="garantias-tabla">

            <thead>
              <tr>
                <th>Activo</th>
                <th>Proveedor</th>
                <th>Número de garantía</th>
                <th>Factura</th>
                <th>Fecha de inicio</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {garantiasFiltradas.length > 0 ? (
                garantiasFiltradas.map((garantia) => {
                  const estado = obtenerEstadoGarantia(
                    garantia.fecha_vencimiento
                  );

                  return (
                    <tr key={garantia.id_garantia}>

                      <td className="garantias-activo">
                        {obtenerNombreActivo(garantia)}
                      </td>

                      <td>
                        {obtenerNombreProveedor(garantia)}
                      </td>

                      <td>
                        {garantia.numero_garantia || "—"}
                      </td>

                      <td>
                        {garantia.numero_factura || "—"}
                      </td>

                      <td>
                        {formatearFecha(garantia.fecha_inicio)}
                      </td>

                      <td>
                        {formatearFecha(garantia.fecha_vencimiento)}
                      </td>

                      <td>
                        <span
                          className={`garantias-estado ${estado
                            .toLowerCase()
                            .replaceAll(" ", "-")}`}
                        >
                          {estado}
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="garantias-btn-principal"
                          onClick={() => abrirEdicion(garantia)}
                        >
                          Editar
                        </button>
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="garantias-vacio">

                    <div className="garantias-vacio-icono">▤</div>

                    <strong>
                      {garantias.length > 0
                        ? "No se encontraron coincidencias"
                        : "No hay garantías registradas"}
                    </strong>

                    <p>
                      {garantias.length > 0
                        ? "Intenta con otro activo, proveedor o número de garantía."
                        : "Las garantías que registres aparecerán en esta tabla."}
                    </p>

                  </td>
                </tr>
              )}
            </tbody>

          </table>
        </div>
      </div>

      <p className="garantias-total">
        Mostrando {garantiasFiltradas.length} de {totalGarantias} garantías
      </p>

    </section>
  );
}

export default Garantias;
