
const express = require("express");
const router = express.Router();
// Consultar tipos de componentes habilitados
router.get("/tipos-componentes", async (req, res) => {
    try {
        const pool = await sql.connect();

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

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar tipos de componentes:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar los tipos de componentes"
        });
    }
});
const { sql } = require("../config/database");

// Consultar las columnas de una tabla
router.get("/columnas/:tabla", async (req, res) => {
    try {
        const tabla = req.params.tabla;

        // Validar el nombre de la tabla
        if (!/^[a-zA-Z0-9_]+$/.test(tabla)) {
            return res.status(400).json({
                mensaje: "Nombre de tabla no válido"
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("tabla", sql.NVarChar, tabla)
            .query(`
                SELECT
                    COLUMN_NAME AS columna,
                    DATA_TYPE AS tipo_dato,
                    IS_NULLABLE AS permite_nulos,
                    CHARACTER_MAXIMUM_LENGTH AS longitud
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = 'dbo'
                  AND TABLE_NAME = @tabla
                ORDER BY ORDINAL_POSITION;
            `);

        res.json({
            tabla,
            total: resultado.recordset.length,
            columnas: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar columnas:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar columnas",
            error: error.message
        });
    }
});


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

// Consultar direcciones
router.get("/direcciones", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_direccion,
                nombre,
                descripcion,
                habilitado
            FROM dbo.CAT_DIRECCION
            WHERE habilitado = 1
            ORDER BY nombre;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar direcciones:", error.message);
        res.status(500).json({
            mensaje: "Error al consultar direcciones"
        });
    }
});

// Consultar departamentos
router.get("/departamentos", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_departamento,
                nombre,
                descripcion,
                id_direccion,
                habilitado
            FROM dbo.CAT_DEPARTAMENTO
            WHERE habilitado = 1
            ORDER BY nombre;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar departamentos:", error.message);
        res.status(500).json({
            mensaje: "Error al consultar departamentos"
        });
    }
});

// Consultar sedes
router.get("/sedes", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_sede,
                nombre,
                direccion,
                habilitado
            FROM dbo.CAT_SEDE
            WHERE habilitado = 1
            ORDER BY nombre;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar sedes:", error.message);
        res.status(500).json({
            mensaje: "Error al consultar sedes"
        });
    }
});

// Consultar ubicaciones
router.get("/ubicaciones", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_ubicacion,
                id_sede,
                nombre,
                edificio,
                piso,
                zona,
                oficina,
                referencia,
                habilitado
            FROM dbo.CAT_UBICACION
            WHERE habilitado = 1
            ORDER BY id_sede, nombre;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar ubicaciones:", error.message);
        res.status(500).json({
            mensaje: "Error al consultar ubicaciones"
        });
    }
});

// Consultar colaboradores activos
router.get("/colaboradores", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_colaborador,
                nombre,
                apellidos,
                id_departamento,
                estado_colaborador
            FROM dbo.SIS_COLABORADOR
            WHERE estado_colaborador = 'Activo'
            ORDER BY nombre, apellidos;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar colaboradores:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar colaboradores"
        });
    }
});


// =============================================
// CONSULTAR TODAS LAS CATEGORÍAS
// =============================================
router.get("/categorias", async (req, res) => {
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
            mensaje: "Error al consultar las categorías."
        });
    }
});

// =============================================
// REGISTRAR CATEGORÍA
// =============================================
router.post("/categorias", async (req, res) => {
    try {
        const nombre = req.body.categoria?.trim();

        if (!nombre) {
            return res.status(400).json({
                mensaje: "Escribe el nombre de la categoría."
            });
        }

        if (nombre.length > 100) {
            return res.status(400).json({
                mensaje: "El nombre no puede superar los 100 caracteres."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("categoria", sql.NVarChar(100), nombre)
            .query(`
                INSERT INTO dbo.CAT_TIPO_ACTIVO (categoria)
                OUTPUT
                    INSERTED.id_tipo_activo,
                    INSERTED.categoria,
                    INSERTED.habilitado
                VALUES (@categoria);
            `);

        res.status(201).json({
            mensaje: "Categoría registrada correctamente.",
            categoria: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al registrar categoría:", error.message);

        if (error.number === 2627 || error.number === 2601) {
            return res.status(409).json({
                mensaje: "Ya existe una categoría con ese nombre."
            });
        }

        res.status(500).json({
            mensaje: "Error al registrar la categoría."
        });
    }
});

// =============================================
// ACTUALIZAR CATEGORÍA
// =============================================
router.put("/categorias/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const nombre = req.body.categoria?.trim();

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                mensaje: "El identificador de la categoría no es válido."
            });
        }

        if (!nombre) {
            return res.status(400).json({
                mensaje: "Escribe el nombre de la categoría."
            });
        }

        if (nombre.length > 100) {
            return res.status(400).json({
                mensaje: "El nombre no puede superar los 100 caracteres."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id", sql.BigInt, id)
            .input("categoria", sql.NVarChar(100), nombre)
            .query(`
                UPDATE dbo.CAT_TIPO_ACTIVO
                SET categoria = @categoria
                OUTPUT
                    INSERTED.id_tipo_activo,
                    INSERTED.categoria,
                    INSERTED.habilitado
                WHERE id_tipo_activo = @id;
            `);

        if (resultado.recordset.length === 0) {
            return res.status(404).json({
                mensaje: "No se encontró la categoría."
            });
        }

        res.json({
            mensaje: "Categoría actualizada correctamente.",
            categoria: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al actualizar categoría:", error.message);

        if (error.number === 2627 || error.number === 2601) {
            return res.status(409).json({
                mensaje: "Ya existe una categoría con ese nombre."
            });
        }

        res.status(500).json({
            mensaje: "Error al actualizar la categoría."
        });
    }
});

// =============================================
// HABILITAR O DESHABILITAR CATEGORÍA
// =============================================
router.patch("/categorias/:id/estado", async (req, res) => {
    try {
        const { id } = req.params;
        const { habilitado } = req.body;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                mensaje: "El identificador de la categoría no es válido."
            });
        }

        if (typeof habilitado !== "boolean") {
            return res.status(400).json({
                mensaje: "El estado de la categoría no es válido."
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
                mensaje: "No se encontró la categoría."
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
