const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT id_configuracion_red AS id,id_configuracion_red,id_activo,direccion_ip,direccion_mac,nombre_host,vlan,dominio,
        fecha_inicio,fecha_fin,estado_configuracion
      FROM dbo.SIS_CONFIGURACION_RED ORDER BY fecha_inicio DESC,id_configuracion_red DESC;
    `);
    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar red:", error.message);
    return res.status(500).json({ mensaje: "No fue posible consultar la configuración de red." });
  }
});

router.post("/", async (req, res) => {
  try {
    const b = req.body, idActivo = Number(b.id_activo);
    if (!Number.isSafeInteger(idActivo) || idActivo <= 0 || !b.fecha_inicio || !b.estado_configuracion) {
      return res.status(400).json({ mensaje: "Activo, fecha de inicio y estado son obligatorios." });
    }
    const pool = await connectDB();
    const result = await pool.request()
      .input("id_activo", sql.BigInt, idActivo)
      .input("direccion_ip", sql.VarChar(45), b.direccion_ip || null)
      .input("direccion_mac", sql.VarChar(17), b.direccion_mac || null)
      .input("nombre_host", sql.NVarChar(100), b.nombre_host || null)
      .input("vlan", sql.NVarChar(50), b.vlan || null)
      .input("dominio", sql.NVarChar(150), b.dominio || null)
      .input("fecha_inicio", sql.Date, b.fecha_inicio)
      .input("fecha_fin", sql.Date, b.fecha_fin || null)
      .input("estado_configuracion", sql.NVarChar(30), b.estado_configuracion)
      .query(`
        INSERT INTO dbo.SIS_CONFIGURACION_RED
          (id_activo,direccion_ip,direccion_mac,nombre_host,vlan,dominio,fecha_inicio,fecha_fin,estado_configuracion)
        OUTPUT INSERTED.id_configuracion_red
        VALUES (@id_activo,@direccion_ip,@direccion_mac,@nombre_host,@vlan,@dominio,@fecha_inicio,@fecha_fin,@estado_configuracion);
      `);
    return res.status(201).json({ mensaje: "Configuración de red registrada.", id: result.recordset[0].id_configuracion_red });
  } catch (error) {
    console.error("Error al registrar configuración de red:", error.message);
    return res.status(500).json({ mensaje: "No fue posible registrar la configuración de red." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id), b = req.body;
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensaje: "Identificador no válido." });
    const pool = await connectDB();
    const result = await pool.request()
      .input("id", sql.BigInt, id).input("id_activo", sql.BigInt, Number(b.id_activo))
      .input("direccion_ip", sql.VarChar(45), b.direccion_ip || null)
      .input("direccion_mac", sql.VarChar(17), b.direccion_mac || null)
      .input("nombre_host", sql.NVarChar(100), b.nombre_host || null)
      .input("vlan", sql.NVarChar(50), b.vlan || null).input("dominio", sql.NVarChar(150), b.dominio || null)
      .input("fecha_inicio", sql.Date, b.fecha_inicio).input("fecha_fin", sql.Date, b.fecha_fin || null)
      .input("estado_configuracion", sql.NVarChar(30), b.estado_configuracion)
      .query(`UPDATE dbo.SIS_CONFIGURACION_RED SET id_activo=@id_activo,direccion_ip=@direccion_ip,direccion_mac=@direccion_mac,
        nombre_host=@nombre_host,vlan=@vlan,dominio=@dominio,fecha_inicio=@fecha_inicio,fecha_fin=@fecha_fin,
        estado_configuracion=@estado_configuracion WHERE id_configuracion_red=@id;
        SELECT @@ROWCOUNT AS filas;`);
    if (!result.recordset[0].filas) return res.status(404).json({ mensaje: "No se encontró la configuración." });
    return res.json({ mensaje: "Configuración de red actualizada." });
  } catch (error) {
    console.error("Error al actualizar red:", error.message);
    return res.status(500).json({ mensaje: "No fue posible actualizar la configuración de red." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensaje: "Identificador no válido." });
    const pool = await connectDB();
    const result = await pool.request().input("id", sql.BigInt, id)
      .query(`DELETE FROM dbo.SIS_CONFIGURACION_RED WHERE id_configuracion_red=@id; SELECT @@ROWCOUNT AS filas;`);
    if (!result.recordset[0].filas) return res.status(404).json({ mensaje: "No se encontró la configuración." });
    return res.json({ mensaje: "Configuración eliminada." });
  } catch (error) {
    console.error("Error al eliminar red:", error.message);
    return res.status(500).json({ mensaje: "No fue posible eliminar la configuración." });
  }
});
module.exports = router;
