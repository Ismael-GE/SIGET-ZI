
const express = require("express");
const router = express.Router();

const { connectDB } = require("../config/database");

// RESUMEN GENERAL
// GET /api/reportes/resumen

router.get("/resumen", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_ACTIVO
        ) AS total_activos,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_COLABORADOR
        ) AS total_colaboradores,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_PROVEEDOR
        ) AS total_proveedores,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_INCIDENCIA
        ) AS total_incidencias,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_MANTENIMIENTO
        ) AS total_mantenimientos,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_GARANTIA_ACTIVO
          WHERE fecha_inicio <= CONVERT(date, SYSDATETIME())
            AND fecha_vencimiento >= CONVERT(date, SYSDATETIME())
        ) AS garantias_vigentes,

        (
          SELECT COUNT_BIG(*)
          FROM dbo.SIS_INSTALACION_SOFTWARE
        ) AS total_instalaciones_software;
    `);

    return res.json(resultado.recordset[0]);
  } catch (error) {
    console.error("Error al generar resumen:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible generar el resumen de reportes.",
    });
  }
});

// ACTIVOS POR ESTADO
// GET /api/reportes/activos-por-estado

router.get("/activos-por-estado", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        e.nombre AS estado,
        COUNT_BIG(a.id_activo) AS total
      FROM dbo.CAT_ESTADO_ACTIVO e
      LEFT JOIN dbo.SIS_ACTIVO a
        ON a.id_estado_activo = e.id_estado_activo
      GROUP BY
        e.id_estado_activo,
        e.nombre
      ORDER BY
        e.nombre ASC;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al generar reporte de activos:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible generar el reporte.",
    });
  }
});

module.exports = router;
