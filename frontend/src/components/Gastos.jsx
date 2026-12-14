
import { useState } from "react";
import {
  registrarGasto,
  actualizarGasto,
  obtenerGastos,
} from "../services/gastosService";
import "./Gastos.css";

const obtenerFechaLocal = () => {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
};

const crearGastoInicial = () => ({
  id_mantenimiento: "",
  id_proveedor: "",
  tipo_gasto: "REFACCION",
  concepto: "",
  descripcion: "",
  cantidad: "1",
  costo_unitario: "",
  descuento: "0",
  importe_impuesto: "0",
  fecha_gasto: obtenerFechaLocal(),
  numero_factura: "",
  cubierto_garantia: false,
});

function Gastos({
  mantenimientos = [],
  proveedores = [],
  gastosMantenimiento = [],
  setGastosMantenimiento = () => {},
}) {
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [gastoEditando, setGastoEditando] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [formularioGasto, setFormularioGasto] = useState(
    crearGastoInicial
  );

  const formatoImporte = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const actualizarCampoGasto = (e) => {
    const { name, value, type, checked } = e.target;

    setFormularioGasto((anterior) => ({
      ...anterior,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const cantidad = Number(formularioGasto.cantidad);
  const costoUnitario = Number(formularioGasto.costo_unitario);
  const descuento = Number(formularioGasto.descuento);
  const impuestos = Number(formularioGasto.importe_impuesto);

  const subtotal =
    (Number.isFinite(cantidad) ? cantidad : 0) *
    (Number.isFinite(costoUnitario) ? costoUnitario : 0);

  const importeTotal = subtotal - descuento + impuestos;

  const abrirNuevoGasto = () => {
    setGastoEditando(null);
    setFormularioGasto(crearGastoInicial());
    setMostrarFormulario(true);
  };

  const abrirEdicion = (gasto) => {
    setGastoEditando(gasto);

    setFormularioGasto({
      id_mantenimiento: String(gasto.id_mantenimiento ?? ""),
      id_proveedor: gasto.id_proveedor
        ? String(gasto.id_proveedor)
        : "",
      tipo_gasto: gasto.tipo_gasto || "OTRO",
      concepto: gasto.concepto || "",
      descripcion: gasto.descripcion || "",
      cantidad: String(gasto.cantidad ?? "1"),
      costo_unitario: String(gasto.costo_unitario ?? ""),
      descuento: String(gasto.descuento ?? "0"),
      importe_impuesto: String(gasto.importe_impuesto ?? "0"),
      fecha_gasto: gasto.fecha_gasto
        ? String(gasto.fecha_gasto).slice(0, 10)
        : obtenerFechaLocal(),
      numero_factura: gasto.numero_factura || "",
      cubierto_garantia: Boolean(gasto.cubierto_garantia),
    });

    setMostrarFormulario(true);
  };

  const cerrarFormulario = () => {
    if (guardando) return;

    setMostrarFormulario(false);
    setGastoEditando(null);
    setFormularioGasto(crearGastoInicial());
  };

  const agregarGasto = async (e) => {
    e.preventDefault();

    if (guardando) return;

    const concepto = formularioGasto.concepto.trim();
    const descripcion = formularioGasto.descripcion.trim();
    const fecha = formularioGasto.fecha_gasto;

    const valoresNumericos = [
      cantidad,
      costoUnitario,
      descuento,
      impuestos,
    ];

    const maximoDecimal = 9999999999999999;

    if (
      !formularioGasto.id_mantenimiento ||
      !concepto ||
      !fecha ||
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha) ||
      !valoresNumericos.every(Number.isFinite) ||
      cantidad <= 0 ||
      costoUnitario < 0 ||
      descuento < 0 ||
      impuestos < 0 ||
      descuento > subtotal ||
      importeTotal < 0 ||
      valoresNumericos.some((valor) => valor > maximoDecimal) ||
      concepto.length > 150 ||
      descripcion.length > 500 ||
      formularioGasto.tipo_gasto.length > 50 ||
      formularioGasto.numero_factura.trim().length > 100
    ) {
      alert(
        "Verifica los datos. El mantenimiento y el concepto son obligatorios; los importes deben ser válidos y el descuento no puede superar el subtotal."
      );
      return;
    }

    const datosGasto = {
      id_mantenimiento: Number(formularioGasto.id_mantenimiento),
      id_proveedor: formularioGasto.id_proveedor
        ? Number(formularioGasto.id_proveedor)
        : null,
      tipo_gasto: formularioGasto.tipo_gasto,
      concepto,
      descripcion,
      cantidad,
      costo_unitario: costoUnitario,
      descuento,
      importe_impuesto: impuestos,
      fecha_gasto: fecha,
      numero_factura: formularioGasto.numero_factura.trim(),
      cubierto_garantia: formularioGasto.cubierto_garantia,
    };

    setGuardando(true);

    try {
      if (gastoEditando) {
        await actualizarGasto(gastoEditando.id, datosGasto);
      } else {
        await registrarGasto(datosGasto);
      }

      const gastosActualizados = await obtenerGastos();
      setGastosMantenimiento(gastosActualizados);

      alert(
        gastoEditando
          ? "El gasto se actualizó correctamente."
          : "El gasto se registró correctamente."
      );

      setMostrarFormulario(false);
      setGastoEditando(null);
      setFormularioGasto(crearGastoInicial());
    } catch (error) {
      alert(
        error.message ||
          (gastoEditando
            ? "No se pudo actualizar el gasto."
            : "No se pudo registrar el gasto.")
      );
    } finally {
      setGuardando(false);
    }
  };

  const totalGastos = gastosMantenimiento.reduce(
    (total, gasto) =>
      total + (Number(gasto.importe_total) || 0),
    0
  );

  return (
    <section className="gastos-page">
      <div className="gastos-header">
        <div>
          <h2>Gestión de gastos</h2>
          <p>Control y seguimiento de los gastos tecnológicos.</p>
        </div>

        <button type="button" onClick={abrirNuevoGasto}>
          + Registrar gasto
        </button>
      </div>

      <div className="gastos-resumen">
        <article className="gastos-card">
          <span>Total de gastos</span>
          <h3>{formatoImporte.format(totalGastos)}</h3>
        </article>

        <article className="gastos-card">
          <span>Gastos registrados</span>
          <h3>{gastosMantenimiento.length}</h3>
        </article>
      </div>

      {mostrarFormulario && (
        <div
          className="gastos-modal-overlay"
          onClick={cerrarFormulario}
        >
          <div
            className="gastos-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gastos-modal-header">
              <div>
                <h3>
                  {gastoEditando
                    ? "Editar gasto"
                    : "Registrar nuevo gasto"}
                </h3>
                <p>
                  {gastoEditando
                    ? "Modifica la información del gasto registrado."
                    : "Ingresa la información de la compra o gasto tecnológico."}
                </p>
              </div>

              <button
                type="button"
                className="gastos-modal-cerrar"
                onClick={cerrarFormulario}
                disabled={guardando}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form onSubmit={agregarGasto}>
              <div className="gastos-form-grid">
                <div className="gastos-form-group">
                  <label htmlFor="gasto-concepto">
                    Concepto del gasto *
                  </label>
                  <input
                    id="gasto-concepto"
                    type="text"
                    name="concepto"
                    maxLength={150}
                    value={formularioGasto.concepto}
                    onChange={actualizarCampoGasto}
                    placeholder="Ej. Compra de batería CMOS"
                    required
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-tipo">Tipo de gasto *</label>
                  <select
                    id="gasto-tipo"
                    name="tipo_gasto"
                    value={formularioGasto.tipo_gasto}
                    onChange={actualizarCampoGasto}
                    required
                    disabled={guardando}
                  >
                    <option value="REFACCION">Refacción</option>
                    <option value="ACCESORIO">Accesorio</option>
                    <option value="CONSUMIBLE">Consumible</option>
                    <option value="SOFTWARE">Software</option>
                    <option value="SERVICIO">Servicio</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </div>

                <div className="gastos-form-group gastos-form-completo">
                  <label htmlFor="gasto-descripcion">Descripción</label>
                  <textarea
                    id="gasto-descripcion"
                    name="descripcion"
                    maxLength={500}
                    value={formularioGasto.descripcion}
                    onChange={actualizarCampoGasto}
                    placeholder="Describe los detalles de la compra..."
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-mantenimiento">
                    Mantenimiento relacionado *
                  </label>
                  <select
                    id="gasto-mantenimiento"
                    name="id_mantenimiento"
                    value={formularioGasto.id_mantenimiento}
                    onChange={actualizarCampoGasto}
                    required
                    disabled={guardando}
                  >
                    <option value="">Selecciona mantenimiento</option>

                    {mantenimientos.map((mantenimiento) => {
                      const id =
                        mantenimiento.id_mantenimiento ??
                        mantenimiento.id;

                      return (
                        <option key={id} value={id}>
                          {mantenimiento.numeroInventario ||
                            mantenimiento.numero_inventario ||
                            "Sin equipo"}{" "}
                          -{" "}
                          {mantenimiento.tipoMantenimiento ||
                            mantenimiento.tipo_mantenimiento ||
                            "Mantenimiento"}{" "}
                          -{" "}
                          {mantenimiento.estadoMantenimiento ||
                            mantenimiento.estado_mantenimiento ||
                            ""}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-proveedor">
                    Proveedor
                  </label>
                  <select
                    id="gasto-proveedor"
                    name="id_proveedor"
                    value={formularioGasto.id_proveedor}
                    onChange={actualizarCampoGasto}
                    disabled={guardando}
                  >
                    <option value="">Sin proveedor asignado</option>

                    {proveedores.map((proveedor) => {
                      const id =
                        proveedor.id_proveedor ?? proveedor.id;

                      const nombre =
                        proveedor.nombre_proveedor ||
                        proveedor.nombre ||
                        proveedor.razon_social ||
                        proveedor.empresa ||
                        `Proveedor ${id}`;

                      return (
                        <option key={id} value={id}>
                          {nombre}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-cantidad">Cantidad *</label>
                  <input
                    id="gasto-cantidad"
                    type="number"
                    name="cantidad"
                    min="0.01"
                    step="0.01"
                    value={formularioGasto.cantidad}
                    onChange={actualizarCampoGasto}
                    required
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-costo">Costo unitario *</label>
                  <input
                    id="gasto-costo"
                    type="number"
                    name="costo_unitario"
                    min="0"
                    step="0.01"
                    value={formularioGasto.costo_unitario}
                    onChange={actualizarCampoGasto}
                    placeholder="0.00"
                    required
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-descuento">Descuento</label>
                  <input
                    id="gasto-descuento"
                    type="number"
                    name="descuento"
                    min="0"
                    step="0.01"
                    value={formularioGasto.descuento}
                    onChange={actualizarCampoGasto}
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-impuesto">Impuestos</label>
                  <input
                    id="gasto-impuesto"
                    type="number"
                    name="importe_impuesto"
                    min="0"
                    step="0.01"
                    value={formularioGasto.importe_impuesto}
                    onChange={actualizarCampoGasto}
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-fecha">Fecha del gasto *</label>
                  <input
                    id="gasto-fecha"
                    type="date"
                    name="fecha_gasto"
                    value={formularioGasto.fecha_gasto}
                    onChange={actualizarCampoGasto}
                    required
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group">
                  <label htmlFor="gasto-factura">
                    Número de factura
                  </label>
                  <input
                    id="gasto-factura"
                    type="text"
                    name="numero_factura"
                    maxLength={100}
                    value={formularioGasto.numero_factura}
                    onChange={actualizarCampoGasto}
                    placeholder="Ej. FAC-00125"
                    disabled={guardando}
                  />
                </div>

                <div className="gastos-form-group gastos-form-completo">
                  <label className="gastos-checkbox">
                    <input
                      type="checkbox"
                      name="cubierto_garantia"
                      checked={formularioGasto.cubierto_garantia}
                      onChange={actualizarCampoGasto}
                      disabled={guardando}
                    />
                    ¿El gasto está cubierto por garantía?
                  </label>
                </div>
              </div>

              <div className="gastos-calculo">
                <div>
                  <span>Subtotal:</span>
                  <strong>{formatoImporte.format(subtotal)}</strong>
                </div>
                <div>
                  <span>Descuento:</span>
                  <strong>{formatoImporte.format(descuento)}</strong>
                </div>
                <div>
                  <span>Impuestos:</span>
                  <strong>{formatoImporte.format(impuestos)}</strong>
                </div>
                <div className="gastos-total">
                  <span>Importe total:</span>
                  <strong>
                    {formatoImporte.format(
                      Number.isFinite(importeTotal) ? importeTotal : 0
                    )}
                  </strong>
                </div>
              </div>

              <div className="gastos-form-actions">
                <button type="submit" disabled={guardando}>
                  {guardando
                    ? "Guardando..."
                    : gastoEditando
                      ? "Guardar cambios"
                      : "Guardar gasto"}
                </button>

                <button
                  type="button"
                  onClick={cerrarFormulario}
                  disabled={guardando}
                  className="gastos-btn-secundario"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="gastos-listado">
        <h3>Desglose de gastos</h3>

        {gastosMantenimiento.length === 0 ? (
          <p>Aún no hay gastos registrados.</p>
        ) : (
          <div className="gastos-tabla-contenedor">
            <table className="gastos-tabla">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Tipo de gasto</th>
                  <th>Equipo relacionado</th>
                  <th>Cantidad</th>
                  <th>Costo unitario</th>
                  <th>Subtotal</th>
                  <th>Descuento</th>
                  <th>Impuestos</th>
                  <th>Importe total</th>
                  <th>Cubierto por garantía</th>
                  <th>Factura</th>
                  <th>Acciones</th>
                </tr>
              </thead>

              <tbody>
                {gastosMantenimiento.map((gasto) => (
                  <tr key={gasto.id_gasto ?? gasto.id}>
                    <td>
                      {gasto.fecha_gasto
                        ? String(gasto.fecha_gasto).slice(0, 10)
                        : "—"}
                    </td>
                    <td>{gasto.concepto}</td>
                    <td>{gasto.tipo_gasto}</td>
                    <td>{gasto.numero_inventario || "—"}</td>
                    <td>{gasto.cantidad}</td>
                    <td>
                      {formatoImporte.format(
                        Number(gasto.costo_unitario) || 0
                      )}
                    </td>
                    <td>
                      {formatoImporte.format(
                        Number(gasto.subtotal) || 0
                      )}
                    </td>
                    <td>
                      {formatoImporte.format(
                        Number(gasto.descuento) || 0
                      )}
                    </td>
                    <td>
                      {formatoImporte.format(
                        Number(gasto.importe_impuesto) || 0
                      )}
                    </td>
                    <td>
                      {formatoImporte.format(
                        Number(gasto.importe_total) || 0
                      )}
                    </td>
                    <td>
                      {gasto.cubierto_garantia ? "Sí" : "No"}
                    </td>
                    <td>{gasto.numero_factura || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="gastos-btn-editar"
                        onClick={() => abrirEdicion(gasto)}
                      >
                        Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default Gastos;
