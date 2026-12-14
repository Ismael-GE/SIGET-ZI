
const express = require("express");
const router = express.Router();

const { connectDB } = require("../config/database");

// ======================================================
// CONSULTAR DIRECCIONES
// Tabla: CAT_DIRECCION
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
      mensaje: "No fue posible consultar las direcciones."
    });
  }
});

// ======================================================
// CONSULTAR DEPARTAMENTOS
// Tabla: CAT_DEPARTAMENTO
// ======================================================

router.get("/departamentos", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        id_departamento,
        id_direccion,
        nombre,
        descripcion,
        habilitado
      FROM dbo.CAT_DEPARTAMENTO
      WHERE habilitado = 1
      ORDER BY nombre;
    `);

    return res.json(resultado.recordset);

  } catch (error) {
    console.error("Error al consultar departamentos:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar los departamentos."
    });
  }
});

// ======================================================
// CONSULTAR SEDES
// Tabla: CAT_SEDE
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
      mensaje: "No fue posible consultar las sedes."
    });
  }
});

// ======================================================
// CONSULTAR UBICACIONES
// Tablas: CAT_UBICACION y CAT_SEDE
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
      mensaje: "No fue posible consultar las ubicaciones."
    });
  }
});

// ======================================================
// CONSULTAR TIPOS DE COMPONENTES HABILITADOS
// Tabla: CAT_TIPO_COMPONENTE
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
      mensaje: "No fue posible consultar los tipos de componentes."
    });
  }
});

module.exports = router;
