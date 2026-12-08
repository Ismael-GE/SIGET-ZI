
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// Consultar todas las categorías
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_tipo_activo,
                categoria,
                habilitado
            FROM dbo.CAT_TIPO_ACTIVO
            ORDER BY categoria;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar categorías:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar las categorías"
        });
    }
});

// Registrar una categoría
router.post("/", async (req, res) => {
    try {
        const { categoria } = req.body;
        const nombreLimpio = typeof categoria === "string"
            ? categoria.trim()
            : "";

        if (!nombreLimpio) {
            return res.status(400).json({
                mensaje: "El nombre de la categoría es obligatorio."
            });
        }

        if (nombreLimpio.length > 50) {
            return res.status(400).json({
                mensaje: "La categoría no puede superar los 50 caracteres."
            });
        }

        const pool = await sql.connect();

        const duplicada = await pool.request()
            .input("categoria", sql.NVarChar(50), nombreLimpio)
            .query(`
                SELECT id_tipo_activo
                FROM dbo.CAT_TIPO_ACTIVO
                WHERE categoria = @categoria;
            `);

        if (duplicada.recordset.length > 0) {
            return res.status(409).json({
                mensaje: "Ya existe una categoría con ese nombre."
            });
        }

        const resultado = await pool.request()
            .input("categoria", sql.NVarChar(50), nombreLimpio)
            .query(`
                INSERT INTO dbo.CAT_TIPO_ACTIVO (
                    categoria,
                    habilitado
                )
                OUTPUT
                    INSERTED.id_tipo_activo,
                    INSERTED.categoria,
                    INSERTED.habilitado
                VALUES (
                    @categoria,
                    1
                );
            `);

        res.status(201).json({
            mensaje: "Categoría registrada correctamente.",
            categoria: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al registrar categoría:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar la categoría."
        });
    }
});

// Editar el nombre de una categoría
router.put("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { categoria } = req.body;
        const nombreLimpio = typeof categoria === "string"
            ? categoria.trim()
            : "";

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                mensaje: "El identificador de la categoría no es válido."
            });
        }

        if (!nombreLimpio) {
            return res.status(400).json({
                mensaje: "El nombre de la categoría es obligatorio."
            });
        }

        if (nombreLimpio.length > 50) {
            return res.status(400).json({
                mensaje: "La categoría no puede superar los 50 caracteres."
            });
        }

        const pool = await sql.connect();

        const existente = await pool.request()
            .input("id", sql.BigInt, id)
            .query(`
                SELECT id_tipo_activo
                FROM dbo.CAT_TIPO_ACTIVO
                WHERE id_tipo_activo = @id;
            `);

        if (existente.recordset.length === 0) {
            return res.status(404).json({
                mensaje: "La categoría no existe."
            });
        }

        const duplicada = await pool.request()
            .input("id", sql.BigInt, id)
            .input("categoria", sql.NVarChar(50), nombreLimpio)
            .query(`
                SELECT id_tipo_activo
                FROM dbo.CAT_TIPO_ACTIVO
                WHERE categoria = @categoria
                  AND id_tipo_activo <> @id;
            `);

        if (duplicada.recordset.length > 0) {
            return res.status(409).json({
                mensaje: "Ya existe otra categoría con ese nombre."
            });
        }

        const resultado = await pool.request()
            .input("id", sql.BigInt, id)
            .input("categoria", sql.NVarChar(50), nombreLimpio)
            .query(`
                UPDATE dbo.CAT_TIPO_ACTIVO
                SET categoria = @categoria
                OUTPUT
                    INSERTED.id_tipo_activo,
                    INSERTED.categoria,
                    INSERTED.habilitado
                WHERE id_tipo_activo = @id;
            `);

        res.json({
            mensaje: "Categoría actualizada correctamente.",
            categoria: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al editar categoría:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar la categoría."
        });
    }
});

// Habilitar o deshabilitar una categoría
router.patch("/:id/estado", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { habilitado } = req.body;

        if (!Number.isSafeInteger(id) || id <= 0) {
            return res.status(400).json({
                mensaje: "El identificador de la categoría no es válido."
            });
        }

        if (typeof habilitado !== "boolean") {
            return res.status(400).json({
                mensaje: "El estado debe ser verdadero o falso."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id", sql.BigInt, id)
            .input("habilitado", sql.Bit, habilitado)
            .query(`
                UPDATE dbo.CAT_TIPO_ACTIVO
                SET habilitado = @habilitado
                OUTPUT
                    INSERTED.id_tipo_activo,
                    INSERTED.categoria,
                    INSERTED.habilitado
                WHERE id_tipo_activo = @id;
            `);

        if (resultado.recordset.length === 0) {
            return res.status(404).json({
                mensaje: "La categoría no existe."
            });
        }

        res.json({
            mensaje: habilitado
                ? "Categoría habilitada correctamente."
                : "Categoría deshabilitada correctamente.",
            categoria: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al cambiar estado de categoría:", error.message);

        res.status(500).json({
            mensaje: "Error al cambiar el estado de la categoría."
        });
    }
});

module.exports = router;
