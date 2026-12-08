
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
        direccion,
        estado_proveedor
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
            .input("estado_proveedor",sql.NVarChar(20),["Activo", "Inactivo"].includes(estado_proveedor)? estado_proveedor: "Activo")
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

// Actualizar proveedor existente
router.put("/:id", async (req, res) => {
    try {
        const id_proveedor = Number(req.params.id);

        const {
            razon_social,
            rfc,
            contacto,
            telefono,
            correo,
            direccion,
            estado_proveedor
        } = req.body;

        if (!Number.isSafeInteger(id_proveedor) || id_proveedor <= 0) {
            return res.status(400).json({
                mensaje: "ID de proveedor no válido."
            });
        }

        if (!razon_social || !razon_social.trim()) {
            return res.status(400).json({
                mensaje: "La razón social es obligatoria."
            });
        }

        if (razon_social.trim().length > 200) {
            return res.status(400).json({
                mensaje: "La razón social no puede superar 200 caracteres."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_proveedor", sql.BigInt, id_proveedor)
            .input("razon_social", sql.NVarChar(200), razon_social.trim())
            .input("rfc", sql.NVarChar(13), rfc?.trim() || null)
            .input("contacto", sql.NVarChar(150), contacto?.trim() || null)
            .input("telefono", sql.NVarChar(30), telefono?.trim() || null)
            .input("correo", sql.NVarChar(254), correo?.trim() || null)
            .input("direccion", sql.NVarChar(300), direccion?.trim() || null)
            .input(
                "estado_proveedor",
                sql.NVarChar(20),
                ["Activo", "Inactivo"].includes(estado_proveedor)
                    ? estado_proveedor
                    : "Activo"
            )
            .query(`
                UPDATE dbo.SIS_PROVEEDOR
                SET
                    razon_social = @razon_social,
                    rfc = @rfc,
                    contacto = @contacto,
                    telefono = @telefono,
                    correo = @correo,
                    direccion = @direccion,
                    estado_proveedor = @estado_proveedor
                WHERE id_proveedor = @id_proveedor;

                SELECT @@ROWCOUNT AS filas_actualizadas;
            `);

        if (resultado.recordset[0].filas_actualizadas === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el proveedor."
            });
        }

        res.json({
            mensaje: "Proveedor actualizado correctamente."
        });

    } catch (error) {
        console.error("Error al actualizar proveedor:", error.message);

        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                mensaje: "El RFC ya está registrado para otro proveedor."
            });
        }

        res.status(500).json({
            mensaje: "Error al actualizar proveedor",
            error: error.message
        });
    }
});
// Cambiar estado de un proveedor (Activo / Inactivo)
router.patch("/:id/estado", async (req, res) => {
    try {
        const id_proveedor = Number(req.params.id);
        const { estado_proveedor } = req.body;

        if (!Number.isSafeInteger(id_proveedor) || id_proveedor <= 0) {
            return res.status(400).json({
                mensaje: "ID de proveedor no válido."
            });
        }

        if (!["Activo", "Inactivo"].includes(estado_proveedor)) {
            return res.status(400).json({
                mensaje: "El estado debe ser Activo o Inactivo."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_proveedor", sql.BigInt, id_proveedor)
            .input("estado_proveedor", sql.NVarChar(20), estado_proveedor)
            .query(`
                UPDATE dbo.SIS_PROVEEDOR
                SET estado_proveedor = @estado_proveedor
                WHERE id_proveedor = @id_proveedor;

                SELECT @@ROWCOUNT AS filas_actualizadas;
            `);

        if (resultado.recordset[0].filas_actualizadas === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el proveedor."
            });
        }

        res.json({
            mensaje: `Proveedor cambiado a estado ${estado_proveedor} correctamente.`
        });

    } catch (error) {
        console.error("Error al cambiar estado del proveedor:", error.message);

        res.status(500).json({
            mensaje: "Error al cambiar el estado del proveedor.",
            error: error.message
        });
    }
});
// Exportar rutas
module.exports = router;

