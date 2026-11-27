
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// Consultar las tablas existentes en SIGET-ZI
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                s.name AS esquema,
                t.name AS tabla
            FROM sys.tables t
            INNER JOIN sys.schemas s
                ON t.schema_id = s.schema_id
            ORDER BY t.name;
        `);

        res.json({
            mensaje: "Tablas consultadas correctamente",
            total: resultado.recordset.length,
            tablas: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar las tablas:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar las tablas",
            error: error.message
        });
    }
});

module.exports = router;
