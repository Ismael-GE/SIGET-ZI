import { useState } from "react";
import { registrarGasto, obtenerGastos } from "../services/gastosService";
import "./Gastos.css";

function Gastos({
  equipos = [],
  mantenimientos = [],
  gastosMantenimiento = [],
  setGastosMantenimiento,
  setMovimientosKardex = () => {},
}) {
  const fechaActual = new Date().toISOString().split("T")[0];

  const gastoInicial = {
    id_mantenimiento: "",
    tipo_gasto: "REFACCION",
    concepto: "",
    descripcion: "",
    cantidad: "1",
    costo_unitario: "",
    descuento: "0",
    importe_impuesto: "0",
    fecha_gasto: fechaActual,
    numero_factura: "",
    cubierto_garantia: false,
  };

  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [formularioGasto, setFormularioGasto] = useState(gastoInicial);

  const formatoImporte = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

    // Actualiza los campos del formulario.
  const actualizarCampoGasto = (e) => {
    const { name, value, type, checked } = e.target;

    if (name === "id_mantenimiento") {
      setFormularioGasto((anterior) => ({ ...anterior, id_mantenimiento: value }));

      return;
    }

    setFormularioGasto((anterior) => ({
      ...anterior,
      [name]: type === "checkbox" ? checked : value,
    }));
  };
  // Calcula los importes del gasto.
  const cantidad = Number(formularioGasto.cantidad) || 0;
  const costoUnitario = Number(formularioGasto.costo_unitario) || 0;
  const descuento = Number(formularioGasto.descuento) || 0;
  const impuestos = Number(formularioGasto.importe_impuesto) || 0;

  const subtotal = cantidad * costoUnitario;
  const importeTotal = Math.max(0, subtotal - descuento + impuestos);



// Registra el gasto.
const agregarGasto = async (e) => {
  e.preventDefault();

  if (
    !Number.isFinite(cantidad) ||
    !Number.isFinite(costoUnitario) ||
    !Number.isFinite(descuento) ||
    !Number.isFinite(impuestos) ||
    cantidad <= 0 ||
    costoUnitario < 0 ||
    descuento < 0 ||
    impuestos < 0 ||
    descuento > subtotal || !formularioGasto.id_mantenimiento || !formularioGasto.concepto.trim() || !formularioGasto.fecha_gasto
  ) {
    alert("Selecciona un mantenimiento y verifica los importes. El descuento no puede ser mayor que el subtotal y no se permiten valores negativos.");
    return;
  }


        const datosGasto = {
      id_mantenimiento: formularioGasto.id_mantenimiento || null,
      tipo_gasto: formularioGasto.tipo_gasto,
      concepto: formularioGasto.concepto.trim(),
      descripcion: formularioGasto.descripcion.trim(),
      cantidad,
      costo_unitario: costoUnitario,
      descuento,
      importe_impuesto: impuestos,
      fecha_gasto: formularioGasto.fecha_gasto,
      numero_factura: formularioGasto.numero_factura.trim(),
      cubierto_garantia: formularioGasto.cubierto_garantia,
    };

    let resultado;

    try {
      resultado = await registrarGasto(datosGasto);
    } catch (error) {
      alert(error.message || "No se pudo guardar el gasto.");
      return;
    }

    try {
      setGastosMantenimiento(await obtenerGastos());
    } catch (error) {
      alert("El gasto se guardó, pero no se pudo actualizar la lista: " + error.message);
    }

    alert("El gasto se registró correctamente.");

    setFormularioGasto({
      ...gastoInicial,
      fecha_gasto: fechaActual,
    });

    setMostrarFormulario(false);
  };

  // Suma los importes que corresponden a la empresa.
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

        <button onClick={() => setMostrarFormulario(true)}>
          + Registrar gasto
        </button>
      </div>

      <div className="gastos-resumen">
        <article className="gastos-card">
          <span>Total de gastos</span>
          <h3>{formatoImporte.format(totalGastos)}</h3>
        </article>

        <article className="gastos-card">
          <span>Compras registradas</span>
          <h3>{gastosMantenimiento.length}</h3>
        </article>
      </div>

      {/* Ventana modal */}
      {mostrarFormulario && (
        <div
          className="gastos-modal-overlay"
          onClick={() => setMostrarFormulario(false)}
        >
          <div
            className="gastos-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gastos-modal-header">
              <div>
                <h3>Registrar nuevo gasto</h3>
                <p>
                  Ingresa la información de la compra o gasto tecnológico.
                </p>
              </div>

              <button
                type="button"
                className="gastos-modal-cerrar"
                onClick={() => setMostrarFormulario(false)}
                aria-label="Cerrar ventana"
              >
                ×
              </button>
            </div>

            <form onSubmit={agregarGasto}>
              <div className="gastos-form-grid">
                <div className="gastos-form-group">
                  <label>Concepto del gasto *</label>
                  <input
                    type="text"
                    name="concepto"
                    value={formularioGasto.concepto}
                    onChange={actualizarCampoGasto}
                    placeholder="Ej. Compra de batería CMOS"
                    required
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Tipo de gasto</label>
                  <select
                    name="tipo_gasto"
                    value={formularioGasto.tipo_gasto}
                    onChange={actualizarCampoGasto}
                  >
                    <option value="REFACCION">Refacción</option>
                    <option value="ACCESORIO">Accesorio</option>
                    <option value="CONSUMIBLE">Consumible</option>
                    <option value="SOFTWARE">Software</option>
                    <option value="SERVICIO">Servicio</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </div>

                <div className="gastos-form-group">
                  <label>Descripción</label>
                  <textarea
                    name="descripcion"
                    value={formularioGasto.descripcion}
                    onChange={actualizarCampoGasto}
                    placeholder="Describe los detalles de la compra..."
                  />
                </div>
                                <div className="gastos-form-group">
                  <label>Mantenimiento relacionado</label>
                  <select
                    name="id_mantenimiento"
                    value={formularioGasto.id_mantenimiento}
                    onChange={actualizarCampoGasto}
                    required
                  >
                    <option value="">Selecciona mantenimiento</option>

                    {mantenimientos.map((mantenimiento) => (
                      <option
                        key={mantenimiento.id}
                        value={mantenimiento.id}
                      >
                        {mantenimiento.numeroInventario || "Sin equipo"} -{" "}
                        {mantenimiento.tipoMantenimiento || "Mantenimiento"} -{" "}
                        {mantenimiento.estadoMantenimiento || ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gastos-form-group">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    name="cantidad"
                    min="1"
                    step="0.01"
                    value={formularioGasto.cantidad}
                    onChange={actualizarCampoGasto}
                    required
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Costo unitario</label>
                  <input
                    type="number"
                    name="costo_unitario"
                    min="0"
                    step="0.01"
                    value={formularioGasto.costo_unitario}
                    onChange={actualizarCampoGasto}
                    placeholder="0.00"
                    required
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Descuento</label>
                  <input
                    type="number"
                    name="descuento"
                    min="0"
                    step="0.01"
                    value={formularioGasto.descuento}
                    onChange={actualizarCampoGasto}
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Impuestos</label>
                  <input
                    type="number"
                    name="importe_impuesto"
                    min="0"
                    step="0.01"
                    value={formularioGasto.importe_impuesto}
                    onChange={actualizarCampoGasto}
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Fecha del gasto</label>
                  <input
                    type="date"
                    name="fecha_gasto"
                    value={formularioGasto.fecha_gasto}
                    onChange={actualizarCampoGasto}
                    required
                  />
                </div>

                <div className="gastos-form-group">
                  <label>Número de factura</label>
                  <input
                    type="text"
                    name="numero_factura"
                    value={formularioGasto.numero_factura}
                    onChange={actualizarCampoGasto}
                    placeholder="Ej. FAC-00125"
                  />
                </div>

                <div className="gastos-form-group">
                  <label className="gastos-checkbox">
                    <input
                      type="checkbox"
                      name="cubierto_garantia"
                      checked={formularioGasto.cubierto_garantia}
                      onChange={actualizarCampoGasto}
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

                <div>
                  <span>Importe total:</span>
                  <strong>{formatoImporte.format(importeTotal)}</strong>
                </div>

                <div>
                  <span>Cubierto por garantía:</span>
                  <strong>{formatoImporte.format(garantia)}</strong>
                </div>

                <div>
                  <span>Importe a cargo de la empresa:</span>
                  <strong>{formatoImporte.format(importeEmpresa)}</strong>
                </div>
              </div>

              <div className="gastos-form-actions">
                <button type="submit">Guardar gasto</button>

                <button
                  type="button"
                  onClick={() => {
                    setMostrarFormulario(false);
                    setFormularioGasto({
                      ...gastoInicial,
                      fecha_gasto: fechaActual,
                    });
                  }}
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
                </tr>
              </thead>

              <tbody>
                {gastosMantenimiento.map((gasto) => {
                  return (
                    <tr key={gasto.id}>
                      <td>{gasto.fecha_gasto}</td>
                      <td>{gasto.concepto}</td>
                      <td>{gasto.tipo_gasto}</td>
                      <td>{gasto.numero_inventario || "—"}</td>
                      <td>
                        {gasto.cantidad}
                      </td>
                      <td>
                        {formatoImporte.format(
                          Number(gasto.costo_unitario) || 0
                        )}
                      </td>
                      <td>
                      {formatoImporte.format(Number(gasto.subtotal) || 0)}
                      </td>
                      <td>
                     {formatoImporte.format(Number(gasto.descuento) || 0)}
                    </td>
                    <td>
                    { formatoImporte.format(Number(gasto.importe_impuesto) || 0)}
                    </td>
                    <td>
                    {formatoImporte.format(Number(gasto.importe_total) || 0)}
                    </td>
                    <td>{gasto.cubierto_garantia ? "Sí" : "No"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export default Gastos;