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
            activos: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar activos:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar los activos"
        });
    }
});

// REGISTRAR UN NUEVO ACTIVO
router.post("/", async (req, res) => {
    try {
        const {
            id_tipo_activo,
            id_estado_activo,
            id_proveedor_adquisicion,
            id_usuario_registro,
            numero_inventario,
            numero_serie,
            marca,
            modelo,
            fecha_adquisicion,
            numero_factura,
            numero_orden_compra,
            fecha_baja,
            observaciones,
            costo_adquisicion,
            moneda,
            motivo_baja
        } = req.body;

        // Validar campos obligatorios
        if (
            !id_tipo_activo ||
            !id_estado_activo ||
            !numero_inventario?.trim()
        ) {
            return res.status(400).json({
                mensaje: "Completa los campos obligatorios del activo."
            });
        }

        const idTipo = Number(id_tipo_activo);
        const idEstado = Number(id_estado_activo);
        const idUsuario = Number(req.usuario.id_usuario);
        const idProveedor = id_proveedor_adquisicion
            ? Number(id_proveedor_adquisicion)
            : null;

        if (
            !Number.isSafeInteger(idTipo) || idTipo <= 0 ||
            !Number.isSafeInteger(idEstado) || idEstado <= 0 ||
            !Number.isSafeInteger(idUsuario) || idUsuario <= 0 ||
            (idProveedor !== null &&
                (!Number.isSafeInteger(idProveedor) || idProveedor <= 0))
        ) {
            return res.status(400).json({
                mensaje: "Los identificadores proporcionados no son válidos."
            });
        }

        const pool = await sql.connect();

        // Comprobar que el usuario existe y está activo
        const usuario = await pool.request()
            .input("id_usuario", sql.BigInt, idUsuario)
            .query(`
                SELECT id_usuario
                FROM dbo.SIS_USUARIO
                WHERE id_usuario = @id_usuario
                  AND estado_usuario = 'Activo';
            `);

        if (usuario.recordset.length === 0) {
            return res.status(400).json({
                mensaje: "El usuario que registra el activo no existe o está inactivo."
            });
        }

        // Insertar el activo
        const resultado = await pool.request()
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .input("id_estado_activo", sql.BigInt, idEstado)
            .input("id_proveedor_adquisicion", sql.BigInt, idProveedor)
            .input("id_usuario_registro", sql.BigInt, idUsuario)
            .input("numero_inventario", sql.NVarChar(50), numero_inventario.trim())
            .input("numero_serie", sql.NVarChar(100), numero_serie?.trim() || null)
            .input("marca", sql.NVarChar(100), marca?.trim() || null)
            .input("modelo", sql.NVarChar(100), modelo?.trim() || null)
            .input("fecha_adquisicion", sql.Date, fecha_adquisicion || null)
            .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
            .input("numero_orden_compra", sql.NVarChar(100), numero_orden_compra?.trim() || null)
            .input("fecha_baja", sql.Date, fecha_baja || null)
            .input("observaciones", sql.NVarChar(1000), observaciones?.trim() || null)
            .input("costo_adquisicion", sql.Decimal(18, 2),
                costo_adquisicion === "" || costo_adquisicion == null
                    ? null
                    : Number(costo_adquisicion))
            .input("moneda", sql.Char(3), moneda?.trim() || null)
            .input("motivo_baja", sql.NVarChar(500), motivo_baja?.trim() || null)
            .query(`
                INSERT INTO dbo.SIS_ACTIVO (
                    id_tipo_activo,
                    id_estado_activo,
                    id_proveedor_adquisicion,
                    id_usuario_registro,
                    numero_inventario,
                    numero_serie,
                    marca,
                    modelo,
                    fecha_adquisicion,
                    numero_factura,
                    numero_orden_compra,
                    fecha_baja,
                    observaciones,
                    costo_adquisicion,
                    moneda,
                    motivo_baja
                )
                OUTPUT INSERTED.id_activo
                VALUES (
                    @id_tipo_activo,
                    @id_estado_activo,
                    @id_proveedor_adquisicion,
                    @id_usuario_registro,
                    @numero_inventario,
                    @numero_serie,
                    @marca,
                    @modelo,
                    @fecha_adquisicion,
                    @numero_factura,
                    @numero_orden_compra,
                    @fecha_baja,
                    @observaciones,
                    @costo_adquisicion,
                    @moneda,
                    @motivo_baja
                );
            `);

        res.status(201).json({
            mensaje: "Activo registrado correctamente.",
            id_activo: resultado.recordset[0].id_activo
        });

    } catch (error) {
        console.error("Error al registrar activo:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar el activo en SQL Server."
        });
    }
});

// ACTUALIZAR UN ACTIVO EXISTENTE
router.put("/:id", async (req, res) => {
    try {
        const idActivo = Number(req.params.id);

        if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
            return res.status(400).json({
                mensaje: "El identificador del activo no es válido."
            });
        }

        const {
            id_tipo_activo,
            id_estado_activo,
            id_proveedor_adquisicion,
            numero_inventario,
            numero_serie,
            marca,
            modelo,
            fecha_adquisicion,
            costo_adquisicion,
            moneda,
            numero_factura,
            numero_orden_compra,
            fecha_baja,
            motivo_baja,
            observaciones
        } = req.body;

        if (
            !id_tipo_activo ||
            !id_estado_activo ||
            !numero_inventario?.trim()
        ) {
            return res.status(400).json({
                mensaje: "Completa los campos obligatorios del activo."
            });
        }

        const idTipo = Number(id_tipo_activo);
        const idEstado = Number(id_estado_activo);
        const idProveedor = id_proveedor_adquisicion
            ? Number(id_proveedor_adquisicion)
            : null;

        if (
            !Number.isSafeInteger(idTipo) || idTipo <= 0 ||
            !Number.isSafeInteger(idEstado) || idEstado <= 0 ||
            (idProveedor !== null &&
                (!Number.isSafeInteger(idProveedor) || idProveedor <= 0))
        ) {
            return res.status(400).json({
                mensaje: "Los identificadores proporcionados no son válidos."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_usuario_actualizacion", sql.BigInt, req.usuario.id_usuario)
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .input("id_estado_activo", sql.BigInt, idEstado)
            .input("id_proveedor_adquisicion", sql.BigInt, idProveedor)
            .input("numero_inventario", sql.NVarChar(50), numero_inventario.trim())
            .input("numero_serie", sql.NVarChar(100), numero_serie?.trim() || null)
            .input("marca", sql.NVarChar(100), marca?.trim() || null)
            .input("modelo", sql.NVarChar(100), modelo?.trim() || null)
            .input("fecha_adquisicion", sql.Date, fecha_adquisicion || null)
            .input("costo_adquisicion", sql.Decimal(18, 2),
                costo_adquisicion === "" || costo_adquisicion == null
                    ? null
                    : Number(costo_adquisicion))
            .input("moneda", sql.Char(3), moneda?.trim() || null)
            .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
            .input("numero_orden_compra", sql.NVarChar(100), numero_orden_compra?.trim() || null)
            .input("fecha_baja", sql.Date, fecha_baja || null)
            .input("motivo_baja", sql.NVarChar(500), motivo_baja?.trim() || null)
            .input("observaciones", sql.NVarChar(1000), observaciones?.trim() || null)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET
                    id_tipo_activo = @id_tipo_activo,
                    id_estado_activo = @id_estado_activo,
                    id_proveedor_adquisicion = @id_proveedor_adquisicion,
                    numero_inventario = @numero_inventario,
                    numero_serie = @numero_serie,
                    marca = @marca,
                    modelo = @modelo,
                    fecha_adquisicion = @fecha_adquisicion,
                    costo_adquisicion = @costo_adquisicion,
                    moneda = @moneda,
                    numero_factura = @numero_factura,
                    numero_orden_compra = @numero_orden_compra,
                    fecha_baja = @fecha_baja,
                    motivo_baja = @motivo_baja,
                    observaciones = @observaciones,
                    id_usuario_actualizacion = @id_usuario_actualizacion,
                    fecha_actualizacion = SYSDATETIME()
                WHERE id_activo = @id_activo;

                SELECT @@ROWCOUNT AS filasAfectadas;
            `);

        if (resultado.recordset[0].filasAfectadas === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el activo que deseas actualizar."
            });
        }

        res.json({
            mensaje: "Activo actualizado correctamente en SQL Server."
        });

    } catch (error) {
        console.error("Error al actualizar activo:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar el activo en SQL Server."
        });
    }
});
// ACTUALIZAR SOLAMENTE EL ESTADO DE UN ACTIVO
router.patch("/:id/estado", async (req, res) => {
    try {
        const idActivo = Number(req.params.id);
        const { estado_activo, fecha_baja, motivo_baja } = req.body;

        if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
            return res.status(400).json({
                mensaje: "El identificador del activo no es válido."
            });
        }

        if (!["Disponible", "En mantenimiento", "Baja"].includes(estado_activo)) {
            return res.status(400).json({
                mensaje: "El estado proporcionado no es válido."
            });
        }

        const pool = await sql.connect();

        const estado = await pool.request()
            .input("nombre", sql.NVarChar(100), estado_activo)
            .query(`
                SELECT id_estado_activo
                FROM dbo.CAT_ESTADO_ACTIVO
                WHERE nombre = @nombre
                  AND habilitado = 1;
            `);

        if (estado.recordset.length === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el estado solicitado."
            });
        }

        const resultado = await pool.request()
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_estado_activo", sql.BigInt, estado.recordset[0].id_estado_activo)
            .input("nombre", sql.NVarChar(100), estado_activo)
            .input("fecha_baja", sql.Date, estado_activo === "Baja" ? (fecha_baja || new Date()) : null)
            .input("motivo_baja", sql.NVarChar(500), estado_activo === "Baja" ? (motivo_baja || null) : null)
            .input("id_usuario_actualizacion", sql.BigInt, req.usuario.id_usuario)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET id_estado_activo=@id_estado_activo,
                    fecha_baja=CASE WHEN @nombre=N'Baja' THEN @fecha_baja ELSE fecha_baja END,
                    motivo_baja=CASE WHEN @nombre=N'Baja' THEN @motivo_baja ELSE motivo_baja END,
                    id_usuario_actualizacion=@id_usuario_actualizacion,
                    fecha_actualizacion=SYSDATETIME()
                WHERE id_activo=@id_activo;
                SELECT @@ROWCOUNT AS filasAfectadas;
            `);

        if (resultado.recordset[0].filasAfectadas === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el activo."
            });
        }

        res.json({
            mensaje: "Estado del activo actualizado correctamente."
        });

    } catch (error) {
        console.error("Error al actualizar estado del activo:", error);

        res.status(500).json({
            mensaje: "Error al actualizar el estado del activo."
        });
    }
});
module.exports = router;

