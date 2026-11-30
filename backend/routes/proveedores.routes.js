
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// Consultar proveedores
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_proveedor,
                razon_social,
                rfc,
                contacto,
                telefono,
                correo,
                direccion,
                estado_proveedor
            FROM dbo.SIS_PROVEEDOR
            ORDER BY razon_social;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar proveedores:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar proveedores",
            error: error.message
        });
    }
});

// Registrar proveedor manualmente
router.post("/", async (req, res) => {
    try {
        const {
            razon_social,
            rfc,
            contacto,
            telefono,
            correo,
            direccion
        } = req.body;

        if (!razon_social || !razon_social.trim()) {
            return res.status(400).json({
                mensaje: "La razón social del proveedor es obligatoria."
            });
        }

        if (razon_social.trim().length > 200) {
            return res.status(400).json({
                mensaje: "La razón social no puede superar 200 caracteres."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("razon_social", sql.NVarChar(200), razon_social.trim())
            .input("rfc", sql.NVarChar(13), rfc?.trim() || null)
            .input("contacto", sql.NVarChar(150), contacto?.trim() || null)
            .input("telefono", sql.NVarChar(30), telefono?.trim() || null)
            .input("correo", sql.NVarChar(254), correo?.trim() || null)
            .input("direccion", sql.NVarChar(300), direccion?.trim() || null)
            .input("estado_proveedor", sql.NVarChar(20), "Activo")
            .query(`
                INSERT INTO dbo.SIS_PROVEEDOR (
                    razon_social,
                    rfc,
                    contacto,
                    telefono,
                    correo,
                    direccion,
                    estado_proveedor
                )
                OUTPUT INSERTED.id_proveedor
                VALUES (
                    @razon_social,
                    @rfc,
                    @contacto,
                    @telefono,
                    @correo,
                    @direccion,
                    @estado_proveedor
                );
            `);

        res.status(201).json({
            mensaje: "Proveedor registrado correctamente.",
            id_proveedor: resultado.recordset[0].id_proveedor
        });

    } catch (error) {
        console.error("Error al registrar proveedor:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar proveedor",
            error: error.message
        });
    }
});

module.exports = router;
