
const express = require("express");
const router = express.Router();

const { connectDB } = require("../config/database");

// ======================================================
// CONSULTAR DIRECCIONES
// ======================================================

router.get("/direcciones", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        id_direccion,
        nombre,
        descripcion,
        habilitado
      FROM dbo.CAT_DIRECCION
      WHERE habilitado = 1
      ORDER BY nombre;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar direcciones:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las direcciones.",
    });
  }
});

// ======================================================
// CONSULTAR DEPARTAMENTOS
// ======================================================

router.get("/departamentos", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        d.id_departamento,
        d.id_direccion,
        d.nombre,
        d.descripcion,
        d.habilitado
      FROM dbo.CAT_DEPARTAMENTO d
      INNER JOIN dbo.CAT_DIRECCION di
        ON di.id_direccion = d.id_direccion
      WHERE d.habilitado = 1
        AND di.habilitado = 1
      ORDER BY d.nombre;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar departamentos:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar los departamentos.",
    });
  }
});

// ======================================================
// CONSULTAR SEDES
// ======================================================

router.get("/sedes", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        id_sede,
        nombre,
        direccion,
        habilitado
      FROM dbo.CAT_SEDE
      WHERE habilitado = 1
      ORDER BY nombre;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar sedes:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las sedes.",
    });
  }
});

// ======================================================
// CONSULTAR UBICACIONES
// ======================================================

router.get("/ubicaciones", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        u.id_ubicacion AS id,
        u.id_ubicacion,
        u.id_sede,
        s.nombre AS sede,
        u.nombre,
        u.edificio,
        u.piso,
        u.zona,
        u.oficina,
        u.referencia,
        u.habilitado
      FROM dbo.CAT_UBICACION u
      INNER JOIN dbo.CAT_SEDE s
        ON s.id_sede = u.id_sede
      WHERE u.habilitado = 1
        AND s.habilitado = 1
      ORDER BY s.nombre, u.nombre;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar ubicaciones:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las ubicaciones.",
    });
  }
});

// ======================================================
// CONSULTAR TIPOS DE COMPONENTES
// ======================================================

router.get("/tipos-componentes", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        id_tipo_componente,
        nombre,
        descripcion,
        habilitado
      FROM dbo.CAT_TIPO_COMPONENTE
      WHERE habilitado = 1
      ORDER BY nombre;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error(
      "Error al consultar tipos de componentes:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar los tipos de componentes.",
    });
  }
});

module.exports = router;
