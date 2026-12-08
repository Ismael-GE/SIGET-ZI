
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// Consultar gastos registrados.
router.get("/", async (req, res) => {
  try {
    const resultado = await sql.query(`
      SELECT
        g.id_gasto AS id,
        g.id_mantenimiento,
        g.id_activo,
        a.numero_inventario,
        g.id_proveedor,
        p.razon_social AS proveedor,
        g.tipo_gasto,
        g.concepto,
        g.descripcion,
        g.cantidad,
        g.unidad_medida,
        g.costo_unitario,
        g.subtotal,
        g.descuento,
        g.impuesto AS importe_impuesto,
        g.importe_total,
        g.importe_empresa,
        g.moneda,
        g.fecha_gasto,
        g.numero_factura,
        g.cubierto_garantia,
        g.importe_cubierto_garantia,
        g.estado
      FROM dbo.SIS_GASTO_MANTENIMIENTO g
      LEFT JOIN dbo.SIS_ACTIVO a
        ON g.id_activo = a.id_activo
      LEFT JOIN dbo.SIS_PROVEEDOR p
        ON g.id_proveedor = p.id_proveedor
      ORDER BY g.id_gasto DESC
    `);

    res.json(resultado.recordset);

  } catch (error) {
    console.error("Error al consultar gastos:", error);
    res.status(500).json({
      mensaje: "Error al consultar los gastos."
    });
  }
});

// Registrar un gasto.
router.post("/", async (req, res) => {
  try {
    const {
      id_mantenimiento,
      id_activo,
      id_proveedor,
      tipo_gasto,
      concepto,
      descripcion,
      cantidad,
      unidad_medida,
      costo_unitario,
      descuento,
      importe_impuesto,
      moneda,
      fecha_gasto,
      numero_factura,
      cubierto_garantia,
      importe_cubierto_garantia
    } = req.body;
        const idMantenimiento = id_mantenimiento
      ? Number(id_mantenimiento)
      : null;

    const idActivo = id_activo
      ? Number(id_activo)
      : null;

    const idProveedor = id_proveedor
      ? Number(id_proveedor)
      : null;
    const valores = [
      Number(cantidad),
      Number(costo_unitario),
      Number(descuento ?? 0),
      Number(importe_impuesto ?? 0),
      Number(importe_cubierto_garantia ?? 0)
    ];

    if (
      !tipo_gasto ||
      !concepto?.trim() ||
      !fecha_gasto ||
      valores.some((valor) => !Number.isFinite(valor)) ||
      valores[0] <= 0 ||
      valores.slice(1).some((valor) => valor < 0)
    ) {
      return res.status(400).json({
        mensaje: "Verifica los datos obligatorios y los importes del gasto."
      });
    }

    const subtotal = valores[0] * valores[1];
    if (valores[2] > subtotal) {
  return res.status(400).json({
    mensaje: "El descuento no puede superar el subtotal del gasto."
  });
}
    const importeTotal = Math.max(
      0,
      subtotal - valores[2] + valores[3]
    );

    const garantia = cubierto_garantia ? valores[4] : 0;

    if (garantia > importeTotal) {
      return res.status(400).json({
        mensaje: "El importe cubierto por garantía no puede superar el total."
      });
    }

    const importeEmpresa = Math.max(0, importeTotal - garantia);
    const resultado = await sql.query`
      INSERT INTO dbo.SIS_GASTO_MANTENIMIENTO (
        id_mantenimiento,
        id_activo,
        id_proveedor,
        tipo_gasto,
        concepto,
        descripcion,
        cantidad,
        unidad_medida,
        costo_unitario,
        subtotal,
        descuento,
        impuesto,
        importe_total,
        importe_empresa,
        moneda,
        fecha_gasto,
        numero_factura,
        cubierto_garantia,
        importe_cubierto_garantia,
        estado
      )
      OUTPUT INSERTED.id_gasto
      VALUES (
        ${idMantenimiento},
        ${idActivo},
        ${idProveedor},
        ${tipo_gasto},
        ${concepto.trim()},
        ${descripcion?.trim() || null},
        ${valores[0]},
        ${unidad_medida || "PIEZA"},
        ${valores[1]},
        ${subtotal},
        ${valores[2]},
        ${valores[3]},
        ${importeTotal},
        ${importeEmpresa},
        ${moneda || "MXN"},
        ${fecha_gasto},
        ${numero_factura?.trim() || null},
        ${Boolean(cubierto_garantia)},
        ${garantia},
        ${"REGISTRADO"}
      )
    `;

    res.status(201).json({
      mensaje: "Gasto registrado correctamente.",
      id: resultado.recordset[0].id_gasto,
      importe_total: importeTotal,
      importe_empresa: importeEmpresa
    });

  } catch (error) {
    console.error("Error al registrar gasto:", error);
    res.status(500).json({
      mensaje: "Error al registrar el gasto."
    });
  }
});

module.exports = router;
