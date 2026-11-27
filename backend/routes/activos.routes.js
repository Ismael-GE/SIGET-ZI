
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// CONSULTAR CATÁLOGOS DE ACTIVOS
router.get("/catalogos", async (req, res) => {
    try {
        const pool = await sql.connect();

        const tipos = await pool.request().query(`
            SELECT
                id_tipo_activo,
                categoria,
                habilitado
            FROM dbo.CAT_TIPO_ACTIVO
            WHERE habilitado = 1
            ORDER BY categoria;
        `);

        const estados = await pool.request().query(`
            SELECT
                id_estado_activo,
                nombre,
                habilitado
            FROM dbo.CAT_ESTADO_ACTIVO
            WHERE habilitado = 1
            ORDER BY nombre;
        `);

        res.json({
            mensaje: "Catálogos consultados correctamente",
            tipos: tipos.recordset,
            estados: estados.recordset
        });

    } catch (error) {
        console.error("Error al consultar catálogos:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar los catálogos"
        });
    }
});

// CONSULTAR ACTIVOS
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                a.id_activo,
                a.id_tipo_activo,
                t.categoria AS tipo_activo,
                a.id_estado_activo,
                e.nombre AS estado_activo,
                a.id_proveedor_adquisicion,
                p.razon_social AS proveedor,
                a.numero_inventario,
                a.numero_serie,
                a.marca,
                a.modelo,
                a.fecha_adquisicion,
                a.costo_adquisicion,
                a.moneda,
                a.numero_factura,
                a.numero_orden_compra,
                a.fecha_baja,
                a.motivo_baja,
                a.observaciones,
                a.fecha_creacion,
                a.fecha_actualizacion
            FROM dbo.SIS_ACTIVO a
            INNER JOIN dbo.CAT_TIPO_ACTIVO t
                ON a.id_tipo_activo = t.id_tipo_activo
            INNER JOIN dbo.CAT_ESTADO_ACTIVO e
                ON a.id_estado_activo = e.id_estado_activo
            LEFT JOIN dbo.SIS_PROVEEDOR p
                ON a.id_proveedor_adquisicion = p.id_proveedor
            ORDER BY a.id_activo DESC;
        `);

        res.json({
            mensaje: "Activos consultados correctamente",
            total: resultado.recordset.length,
            activos: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar activos:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar los activos"
        });
    }
});

module.exports = router;
