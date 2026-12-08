const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");
router.get("/", async (req, res) => {
  try {
    const pool = await connectDB();
    const top = Math.min(Math.max(Number(req.query.limite) || 500, 1), 2000);
    const result = await pool.request().input("limite", sql.Int, top).query(`
      SELECT TOP (@limite) a.id_registro_actividad,a.id_usuario,u.nombre_usuario,
        a.fecha_hora,a.modulo,a.accion,a.tabla_afectada,a.id_registro_afectado,
        a.descripcion,a.resultado,a.direccion_ip
      FROM dbo.SIS_REGISTRO_ACTIVIDAD a
      LEFT JOIN dbo.SIS_USUARIO u ON u.id_usuario=a.id_usuario
      ORDER BY a.fecha_hora DESC,a.id_registro_actividad DESC;
    `);
    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar auditoría:", error.message);
    return res.status(500).json({ mensaje: "No fue posible consultar la auditoría." });
  }
});
module.exports = router;
