const express = require("express");
const router = express.Router();
const { connectDB } = require("../config/database");
router.get("/", async (_req,res)=>{
  try { const pool=await connectDB();const result=await pool.request().query("SELECT DB_NAME() AS base_datos,@@VERSION AS version_sql, SYSDATETIME() AS fecha_servidor;");
    return res.json({conexion:"correcta",...result.recordset[0]});
  } catch(error){return res.status(503).json({conexion:"no_disponible",mensaje:"No fue posible consultar SQL Server."});}
});
module.exports=router;
