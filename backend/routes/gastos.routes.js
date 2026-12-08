const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// Los importes derivados se calculan en consulta: el diccionario solo guarda
// cantidad, costo_unitario, descuento e impuesto.
router.get("/", async (req, res) => {
  try {
    const pool = await sql.connect();
    const resultado = await pool.request().query(`
      SELECT
        g.id_gasto AS id,
        g.id_gasto,
        g.id_mantenimiento,
        m.id_activo,
        a.numero_inventario,
        g.id_proveedor,
        p.razon_social AS proveedor,
        g.tipo_gasto,
        g.concepto,
        g.descripcion,
        g.cantidad,
        g.costo_unitario,
        CAST(g.cantidad * g.costo_unitario AS DECIMAL(18,2)) AS subtotal,
        g.descuento,
        g.impuesto AS importe_impuesto,
        CAST(g.cantidad * g.costo_unitario - g.descuento + g.impuesto AS DECIMAL(18,2)) AS importe_total,
        g.fecha_gasto,
        g.numero_factura,
        g.cubierto_garantia,
        g.cubierto_garantia
      FROM dbo.SIS_GASTO_MANTENIMIENTO g
      INNER JOIN dbo.SIS_MANTENIMIENTO m ON m.id_mantenimiento = g.id_mantenimiento
      INNER JOIN dbo.SIS_ACTIVO a ON a.id_activo = m.id_activo
      LEFT JOIN dbo.SIS_PROVEEDOR p ON p.id_proveedor = g.id_proveedor
      ORDER BY g.fecha_gasto DESC, g.id_gasto DESC;
    `);
    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar gastos:", error.message);
    return res.status(500).json({ mensaje: "Error al consultar los gastos." });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      id_mantenimiento, id_proveedor, tipo_gasto, concepto, descripcion,
      cantidad, costo_unitario, descuento = 0, importe_impuesto = 0,
      fecha_gasto, numero_factura, cubierto_garantia = false
    } = req.body;

    const idMantenimiento = Number(id_mantenimiento);
    const idProveedor = id_proveedor ? Number(id_proveedor) : null;
    const cantidadN = Number(cantidad);
    const costoN = Number(costo_unitario);
    const descuentoN = Number(descuento);
    const impuestoN = Number(importe_impuesto);

    if (!Number.isSafeInteger(idMantenimiento) || idMantenimiento <= 0 ||
        !tipo_gasto || !concepto?.trim() || !fecha_gasto ||
        !Number.isFinite(cantidadN) || cantidadN <= 0 ||
        !Number.isFinite(costoN) || costoN < 0 ||
        !Number.isFinite(descuentoN) || descuentoN < 0 ||
        !Number.isFinite(impuestoN) || impuestoN < 0) {
      return res.status(400).json({ mensaje: "Verifica los campos requeridos y los importes del gasto." });
    }

    const subtotal = cantidadN * costoN;
    if (descuentoN > subtotal) {
      return res.status(400).json({ mensaje: "El descuento no puede superar el subtotal." });
    }
    if (tipo_gasto.length > 50 || concepto.trim().length > 150 ||
        (descripcion && descripcion.length > 500) ||
        (numero_factura && numero_factura.length > 100)) {
      return res.status(400).json({ mensaje: "Uno o más campos superan la longitud permitida por SIGET-ZI." });
    }

    const pool = await sql.connect();
    const resultado = await pool.request()
      .input("id_mantenimiento", sql.BigInt, idMantenimiento)
      .input("id_proveedor", sql.BigInt, idProveedor)
      .input("tipo_gasto", sql.NVarChar(50), tipo_gasto)
      .input("concepto", sql.NVarChar(150), concepto.trim())
      .input("descripcion", sql.NVarChar(500), descripcion?.trim() || null)
      .input("cantidad", sql.Decimal(18, 2), cantidadN)
      .input("costo_unitario", sql.Decimal(18, 2), costoN)
      .input("descuento", sql.Decimal(18, 2), descuentoN)
      .input("impuesto", sql.Decimal(18, 2), impuestoN)
      .input("fecha_gasto", sql.Date, fecha_gasto)
      .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
      .input("cubierto_garantia", sql.Bit, Boolean(cubierto_garantia))
      .query(`
        INSERT INTO dbo.SIS_GASTO_MANTENIMIENTO (
          id_mantenimiento, id_proveedor, tipo_gasto, concepto, descripcion,
          cantidad, costo_unitario, descuento, impuesto, fecha_gasto,
          numero_factura, cubierto_garantia
        )
        OUTPUT INSERTED.id_gasto
        VALUES (
          @id_mantenimiento, @id_proveedor, @tipo_gasto, @concepto, @descripcion,
          @cantidad, @costo_unitario, @descuento, @impuesto, @fecha_gasto,
          @numero_factura, @cubierto_garantia
        );
      `);

    return res.status(201).json({
      mensaje: "Gasto registrado correctamente.",
      id_gasto: resultado.recordset[0].id_gasto,
      importe_total: subtotal - descuentoN + impuestoN
    });
  } catch (error) {
    console.error("Error al registrar gasto:", error.message);
    return res.status(500).json({ mensaje: "Error al registrar el gasto." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id=Number(req.params.id), b=req.body;
    if(!Number.isSafeInteger(id)||id<=0)return res.status(400).json({mensaje:"Identificador no válido."});
    const cantidadN=Number(b.cantidad), costoN=Number(b.costo_unitario), descuentoN=Number(b.descuento ?? 0), impuestoN=Number(b.importe_impuesto ?? 0);
    if(!b.id_mantenimiento||!b.tipo_gasto||!b.concepto?.trim()||!b.fecha_gasto||!Number.isFinite(cantidadN)||cantidadN<=0||!Number.isFinite(costoN)||costoN<0||!Number.isFinite(descuentoN)||descuentoN<0||!Number.isFinite(impuestoN)||impuestoN<0||descuentoN>cantidadN*costoN){
      return res.status(400).json({mensaje:"Verifica los campos obligatorios y los importes del gasto."});
    }
    const pool=await sql.connect();
    const result=await pool.request().input("id",sql.BigInt,id).input("id_mantenimiento",sql.BigInt,Number(b.id_mantenimiento))
      .input("id_proveedor",sql.BigInt,b.id_proveedor?Number(b.id_proveedor):null)
      .input("tipo_gasto",sql.NVarChar(50),b.tipo_gasto).input("concepto",sql.NVarChar(150),b.concepto.trim())
      .input("descripcion",sql.NVarChar(500),b.descripcion?.trim()||null)
      .input("cantidad",sql.Decimal(18,2),cantidadN).input("costo_unitario",sql.Decimal(18,2),costoN)
      .input("descuento",sql.Decimal(18,2),descuentoN).input("impuesto",sql.Decimal(18,2),impuestoN)
      .input("fecha_gasto",sql.Date,b.fecha_gasto).input("numero_factura",sql.NVarChar(100),b.numero_factura?.trim()||null)
      .input("cubierto_garantia",sql.Bit,Boolean(b.cubierto_garantia))
      .query(`UPDATE dbo.SIS_GASTO_MANTENIMIENTO SET id_mantenimiento=@id_mantenimiento,id_proveedor=@id_proveedor,
        tipo_gasto=@tipo_gasto,concepto=@concepto,descripcion=@descripcion,cantidad=@cantidad,costo_unitario=@costo_unitario,
        descuento=@descuento,impuesto=@impuesto,fecha_gasto=@fecha_gasto,numero_factura=@numero_factura,cubierto_garantia=@cubierto_garantia
        WHERE id_gasto=@id; SELECT @@ROWCOUNT AS filas;`);
    if(!result.recordset[0].filas)return res.status(404).json({mensaje:"No se encontró el gasto."});
    return res.json({mensaje:"Gasto actualizado correctamente."});
  }catch(error){console.error("Error al actualizar gasto:",error.message);return res.status(500).json({mensaje:"No fue posible actualizar el gasto."});}
});

router.delete("/:id", async (req, res) => {
  try {
    const id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<=0)return res.status(400).json({mensaje:"Identificador no válido."});
    const pool=await sql.connect();
    const result=await pool.request().input("id",sql.BigInt,id).query(`DELETE FROM dbo.SIS_GASTO_MANTENIMIENTO WHERE id_gasto=@id; SELECT @@ROWCOUNT AS filas;`);
    if(!result.recordset[0].filas)return res.status(404).json({mensaje:"No se encontró el gasto."});
    return res.json({mensaje:"Gasto eliminado."});
  }catch(error){console.error("Error al eliminar gasto:",error.message);return res.status(500).json({mensaje:"No fue posible eliminar el gasto."});}
});

module.exports = router;
