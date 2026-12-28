const express = require("express");
const router = express.Router();

const { connectDB } = require("../config/database");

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