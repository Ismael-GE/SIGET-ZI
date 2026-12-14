
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

const validarFecha = (fecha) => {
  if (
    typeof fecha !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return false;
  }

  const [anio, mes, dia] = fecha.split("-").map(Number);
  const fechaValidar = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    fechaValidar.getUTCFullYear() === anio &&
    fechaValidar.getUTCMonth() === mes - 1 &&
    fechaValidar.getUTCDate() === dia
  );
};

const validarGasto = (body) => {
  const idMantenimiento = Number(body.id_mantenimiento);

  const idProveedor =
    body.id_proveedor === null ||
    body.id_proveedor === undefined ||
    body.id_proveedor === ""
      ? null
      : Number(body.id_proveedor);

  const cantidad = Number(body.cantidad);
  const costo = Number(body.costo_unitario);
  const descuento = Number(body.descuento ?? 0);
  const impuesto = Number(body.importe_impuesto ?? 0);

  const tipoGasto =
    typeof body.tipo_gasto === "string"
      ? body.tipo_gasto.trim()
      : "";

  const concepto =
    typeof body.concepto === "string"
      ? body.concepto.trim()
      : "";

  const descripcion =
    typeof body.descripcion === "string"
      ? body.descripcion.trim()
      : "";

  const factura =
    typeof body.numero_factura === "string"
      ? body.numero_factura.trim()
      : "";

  const maximoDecimal = 9999999999999999;

  if (
    !Number.isSafeInteger(idMantenimiento) ||
    idMantenimiento <= 0
  ) {
    return { error: "Selecciona un mantenimiento válido." };
  }

  if (
    idProveedor !== null &&
    (!Number.isSafeInteger(idProveedor) || idProveedor <= 0)
  ) {
    return { error: "El proveedor seleccionado no es válido." };
  }

  if (
    !tipoGasto ||
    tipoGasto.length > 50 ||
    !concepto ||
    concepto.length > 150 ||
    descripcion.length > 500 ||
    factura.length > 100
  ) {
    return {
      error: "Verifica los campos de texto y sus longitudes permitidas.",
    };
  }

  if (
    !validarFecha(body.fecha_gasto) ||
    !Number.isFinite(cantidad) ||
    !Number.isFinite(costo) ||
    !Number.isFinite(descuento) ||
    !Number.isFinite(impuesto) ||
    cantidad <= 0 ||
    costo < 0 ||
    descuento < 0 ||
    impuesto < 0 ||
    [cantidad, costo, descuento, impuesto].some(
      (valor) => valor > maximoDecimal
    )
  ) {
    return {
      error: "Verifica la fecha y los importes del gasto.",
    };
  }

  const subtotal = cantidad * costo;

  if (
    !Number.isFinite(subtotal) ||
    subtotal > maximoDecimal ||
    descuento > subtotal
  ) {
    return {
      error: "El descuento no puede superar el subtotal.",
    };
  }

  const importeTotal = subtotal - descuento + impuesto;

  if (
    !Number.isFinite(importeTotal) ||
    importeTotal > maximoDecimal
  ) {
    return {
      error: "El importe total supera el límite permitido.",
    };
  }

  if (
    typeof body.cubierto_garantia !== "boolean" &&
    body.cubierto_garantia !== 0 &&
    body.cubierto_garantia !== 1 &&
    body.cubierto_garantia !== undefined
  ) {
    return {
      error: "El indicador de cobertura de garantía no es válido.",
    };
  }

  return {
    datos: {
      idMantenimiento,
      idProveedor,
      tipoGasto,
      concepto,
      descripcion,
      cantidad,
      costo,
      descuento,
      impuesto,
      fecha: body.fecha_gasto,
      factura,
      cubiertoGarantia: Boolean(body.cubierto_garantia),
      subtotal,
      importeTotal,
    },
  };
};

const guardarGasto = (request, datos) => {
  return request
    .input("id_mantenimiento", sql.BigInt, datos.idMantenimiento)
    .input("id_proveedor", sql.BigInt, datos.idProveedor)
    .input("tipo_gasto", sql.NVarChar(50), datos.tipoGasto)
    .input("concepto", sql.NVarChar(150), datos.concepto)
    .input(
      "descripcion",
      sql.NVarChar(500),
      datos.descripcion || null
    )
    .input("cantidad", sql.Decimal(18, 2), datos.cantidad)
    .input("costo_unitario", sql.Decimal(18, 2), datos.costo)
    .input("descuento", sql.Decimal(18, 2), datos.descuento)
    .input("impuesto", sql.Decimal(18, 2), datos.impuesto)
    .input("fecha_gasto", sql.Date, datos.fecha)
    .input(
      "numero_factura",
      sql.NVarChar(100),
      datos.factura || null
    )
    .input(
      "cubierto_garantia",
      sql.Bit,
      datos.cubiertoGarantia
    );
};

// Consultar gastos.
router.get("/", async (_req, res) => {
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
        CAST(
          g.cantidad * g.costo_unitario
          AS DECIMAL(18,2)
        ) AS subtotal,
        g.descuento,
        g.impuesto AS importe_impuesto,
        CAST(
          g.cantidad * g.costo_unitario
          - g.descuento
          + g.impuesto
          AS DECIMAL(18,2)
        ) AS importe_total,
        g.fecha_gasto,
        g.numero_factura,
        g.cubierto_garantia
      FROM dbo.SIS_GASTO_MANTENIMIENTO g
      INNER JOIN dbo.SIS_MANTENIMIENTO m
        ON m.id_mantenimiento = g.id_mantenimiento
      INNER JOIN dbo.SIS_ACTIVO a
        ON a.id_activo = m.id_activo
      LEFT JOIN dbo.SIS_PROVEEDOR p
        ON p.id_proveedor = g.id_proveedor
      ORDER BY g.fecha_gasto DESC, g.id_gasto DESC;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar gastos:", error);

    return res.status(500).json({
      mensaje: "Error al consultar los gastos.",
    });
  }
});

// Registrar gasto.
router.post("/", async (req, res) => {
  let transaccion = null;

  try {
    const validacion = validarGasto(req.body || {});

    if (validacion.error) {
      return res.status(400).json({
        mensaje: validacion.error,
      });
    }

    const datos = validacion.datos;
    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    // Verificar y bloquear el mantenimiento asociado.
    const mantenimientoResult = await new sql.Request(transaccion)
      .input(
        "id_mantenimiento",
        sql.BigInt,
        datos.idMantenimiento
      )
      .query(`
        SELECT
          m.id_mantenimiento,
          m.id_activo,
          a.numero_inventario
        FROM dbo.SIS_MANTENIMIENTO m WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_ACTIVO a
          ON a.id_activo = m.id_activo
        WHERE m.id_mantenimiento = @id_mantenimiento;
      `);

    if (mantenimientoResult.recordset.length === 0) {
      await transaccion.rollback();
      transaccion = null;

      return res.status(400).json({
        mensaje: "El mantenimiento seleccionado no existe o no tiene un activo asociado.",
      });
    }

    const request = new sql.Request(transaccion);
    await guardarGasto(request, datos);

    const resultado = await request.query(`
      INSERT INTO dbo.SIS_GASTO_MANTENIMIENTO (
        id_mantenimiento,
        id_proveedor,
        tipo_gasto,
        concepto,
        descripcion,
        cantidad,
        costo_unitario,
        descuento,
        impuesto,
        fecha_gasto,
        numero_factura,
        cubierto_garantia
      )
      OUTPUT INSERTED.id_gasto
      VALUES (
        @id_mantenimiento,
        @id_proveedor,
        @tipo_gasto,
        @concepto,
        @descripcion,
        @cantidad,
        @costo_unitario,
        @descuento,
        @impuesto,
        @fecha_gasto,
        @numero_factura,
        @cubierto_garantia
      );
    `);

    const idGasto = resultado.recordset[0].id_gasto;

    await transaccion.commit();
    transaccion = null;

    return res.status(201).json({
      mensaje: "Gasto registrado correctamente.",
      id_gasto: idGasto,
      importe_total: datos.importeTotal,
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir transacción de gasto:",
          errorRollback
        );
      }
    }

    console.error("Error al registrar gasto:", error);

    return res.status(500).json({
      mensaje: "Error al registrar el gasto.",
    });
  }
});

// Actualizar gasto.
router.put("/:id", async (req, res) => {
  let transaccion = null;

  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const validacion = validarGasto(req.body || {});

    if (validacion.error) {
      return res.status(400).json({
        mensaje: validacion.error,
      });
    }

    const datos = validacion.datos;
    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    // Bloquear y verificar el gasto que se actualizará.
    const gastoAnterior = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          g.id_gasto,
          g.id_mantenimiento,
          m.id_activo
        FROM dbo.SIS_GASTO_MANTENIMIENTO g WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_MANTENIMIENTO m
          ON m.id_mantenimiento = g.id_mantenimiento
        WHERE g.id_gasto = @id;
      `);

    if (gastoAnterior.recordset.length === 0) {
      await transaccion.rollback();
      transaccion = null;

      return res.status(404).json({
        mensaje: "No se encontró el gasto.",
      });
    }

    // Verificar y bloquear el mantenimiento nuevo.
    const mantenimientoResult = await new sql.Request(transaccion)
      .input(
        "id_mantenimiento",
        sql.BigInt,
        datos.idMantenimiento
      )
      .query(`
        SELECT
          m.id_mantenimiento,
          m.id_activo,
          a.numero_inventario
        FROM dbo.SIS_MANTENIMIENTO m WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_ACTIVO a
          ON a.id_activo = m.id_activo
        WHERE m.id_mantenimiento = @id_mantenimiento;
      `);

    if (mantenimientoResult.recordset.length === 0) {
      await transaccion.rollback();
      transaccion = null;

      return res.status(400).json({
        mensaje: "El mantenimiento seleccionado no existe o no tiene un activo asociado.",
      });
    }

    const request = new sql.Request(transaccion);

    request.input("id", sql.BigInt, id);
    await guardarGasto(request, datos);

    const resultado = await request.query(`
      UPDATE dbo.SIS_GASTO_MANTENIMIENTO
      SET
        id_mantenimiento = @id_mantenimiento,
        id_proveedor = @id_proveedor,
        tipo_gasto = @tipo_gasto,
        concepto = @concepto,
        descripcion = @descripcion,
        cantidad = @cantidad,
        costo_unitario = @costo_unitario,
        descuento = @descuento,
        impuesto = @impuesto,
        fecha_gasto = @fecha_gasto,
        numero_factura = @numero_factura,
        cubierto_garantia = @cubierto_garantia
      WHERE id_gasto = @id;

      SELECT @@ROWCOUNT AS filas;
    `);

    if (!resultado.recordset[0].filas) {
      throw new Error("No se pudo actualizar el gasto.");
    }

    await transaccion.commit();
    transaccion = null;

    return res.json({
      mensaje: "Gasto actualizado correctamente.",
      importe_total: datos.importeTotal,
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir transacción de gasto:",
          errorRollback
        );
      }
    }

    console.error("Error al actualizar gasto:", error);

    return res.status(500).json({
      mensaje: "No fue posible actualizar el gasto.",
    });
  }
});

module.exports = router;
