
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

// CONSULTAR ACTIVOS Y SUS DATOS TÉCNICOS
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
                a.fecha_actualizacion,

                d.tipo_equipo,
                d.sistema_operativo,
                d.procesador,
                d.memoria_ram,
                d.almacenamiento,
                d.tamano_pantalla,
                d.resolucion,
                d.tipo_lectura_codigo,
                d.tipo_conexion,
                d.consumible,
                d.tipo_impresion,
                d.color,
                d.imei,
                d.numero_telefonico,
                d.conectividad_movil,
                d.tipo_dispositivo_red,
                d.numero_puertos,
                d.velocidad_puertos,
                d.tipo_conexion_red,
                d.estandar_wifi,
                d.firmware

            FROM dbo.SIS_ACTIVO a

            INNER JOIN dbo.CAT_TIPO_ACTIVO t
                ON a.id_tipo_activo = t.id_tipo_activo

            INNER JOIN dbo.CAT_ESTADO_ACTIVO e
                ON a.id_estado_activo = e.id_estado_activo

            LEFT JOIN dbo.SIS_PROVEEDOR p
                ON a.id_proveedor_adquisicion = p.id_proveedor

            LEFT JOIN dbo.SIS_DETALLE_TECNICO_ACTIVO d
                ON a.id_activo = d.id_activo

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
            motivo_baja,

            // DATOS TÉCNICOS
            tipo_equipo,
            sistema_operativo,
            procesador,
            memoria_ram,
            almacenamiento,
            tamano_pantalla,
            resolucion,
            tipo_lectura_codigo,
            tipo_conexion,
            consumible,
            tipo_impresion,
            color,
            imei,
            numero_telefonico,
            conectividad_movil,
            tipo_dispositivo_red,
            numero_puertos,
            velocidad_puertos,
            tipo_conexion_red,
            estandar_wifi,
            firmware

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

        // COMPROBAR QUE EL USUARIO ESTÉ ACTIVO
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

        // REGISTRAR ACTIVO Y DATOS TÉCNICOS EN UNA TRANSACCIÓN
        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            const requestActivo = new sql.Request(transaction);

            const resultado = await requestActivo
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
                .input("observaciones", sql.NVarChar(2000), observaciones?.trim() || null)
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

            const idActivoNuevo = resultado.recordset[0].id_activo;

            // INSERTAR DETALLE TÉCNICO
            const requestDetalle = new sql.Request(transaction);

            await requestDetalle
                .input("id_activo", sql.BigInt, idActivoNuevo)
                .input("tipo_equipo", sql.NVarChar(100), tipo_equipo?.trim() || null)
                .input("sistema_operativo", sql.NVarChar(150), sistema_operativo?.trim() || null)
                .input("procesador", sql.NVarChar(200), procesador?.trim() || null)
                .input("memoria_ram", sql.NVarChar(100), memoria_ram?.trim() || null)
                .input("almacenamiento", sql.NVarChar(150), almacenamiento?.trim() || null)
                .input("tamano_pantalla", sql.NVarChar(50), tamano_pantalla?.trim() || null)
                .input("resolucion", sql.NVarChar(100), resolucion?.trim() || null)
                .input("tipo_lectura_codigo", sql.NVarChar(100), tipo_lectura_codigo?.trim() || null)
                .input("tipo_conexion", sql.NVarChar(100), tipo_conexion?.trim() || null)
                .input("consumible", sql.NVarChar(100), consumible?.trim() || null)
                .input("tipo_impresion", sql.NVarChar(100), tipo_impresion?.trim() || null)
                .input("color", sql.NVarChar(50), color?.trim() || null)
                .input("imei", sql.NVarChar(50), imei?.trim() || null)
                .input("numero_telefonico", sql.NVarChar(30), numero_telefonico?.trim() || null)
                .input("conectividad_movil", sql.NVarChar(100), conectividad_movil?.trim() || null)
                .input("tipo_dispositivo_red", sql.NVarChar(100), tipo_dispositivo_red?.trim() || null)
                .input("numero_puertos", sql.Int,
                    numero_puertos === "" || numero_puertos == null
                        ? null
                        : Number(numero_puertos))
                .input("velocidad_puertos", sql.NVarChar(100), velocidad_puertos?.trim() || null)
                .input("tipo_conexion_red", sql.NVarChar(100), tipo_conexion_red?.trim() || null)
                .input("estandar_wifi", sql.NVarChar(100), estandar_wifi?.trim() || null)
                .input("firmware", sql.NVarChar(150), firmware?.trim() || null)
                .query(`
                    INSERT INTO dbo.SIS_DETALLE_TECNICO_ACTIVO (
                        id_activo,
                        tipo_equipo,
                        sistema_operativo,
                        procesador,
                        memoria_ram,
                        almacenamiento,
                        tamano_pantalla,
                        resolucion,
                        tipo_lectura_codigo,
                        tipo_conexion,
                        consumible,
                        tipo_impresion,
                        color,
                        imei,
                        numero_telefonico,
                        conectividad_movil,
                        tipo_dispositivo_red,
                        numero_puertos,
                        velocidad_puertos,
                        tipo_conexion_red,
                        estandar_wifi,
                        firmware
                    )
                    VALUES (
                        @id_activo,
                        @tipo_equipo,
                        @sistema_operativo,
                        @procesador,
                        @memoria_ram,
                        @almacenamiento,
                        @tamano_pantalla,
                        @resolucion,
                        @tipo_lectura_codigo,
                        @tipo_conexion,
                        @consumible,
                        @tipo_impresion,
                        @color,
                        @imei,
                        @numero_telefonico,
                        @conectividad_movil,
                        @tipo_dispositivo_red,
                        @numero_puertos,
                        @velocidad_puertos,
                        @tipo_conexion_red,
                        @estandar_wifi,
                        @firmware
                    );
                `);

            await transaction.commit();

            res.status(201).json({
                mensaje: "Activo registrado correctamente.",
                id_activo: idActivoNuevo
            });

        } catch (error) {
            await transaction.rollback();
            throw error;
        }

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
            observaciones,

            // DATOS TÉCNICOS
            tipo_equipo,
            sistema_operativo,
            procesador,
            memoria_ram,
            almacenamiento,
            tamano_pantalla,
            resolucion,
            tipo_lectura_codigo,
            tipo_conexion,
            consumible,
            tipo_impresion,
            color,
            imei,
            numero_telefonico,
            conectividad_movil,
            tipo_dispositivo_red,
            numero_puertos,
            velocidad_puertos,
            tipo_conexion_red,
            estandar_wifi,
            firmware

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

        const idUsuario = Number(req.usuario.id_usuario);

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
        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            // ACTUALIZAR DATOS GENERALES
            const requestActivo = new sql.Request(transaction);

            const resultado = await requestActivo
                .input("id_activo", sql.BigInt, idActivo)
                .input("id_usuario_actualizacion", sql.BigInt, idUsuario)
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
                .input("observaciones", sql.NVarChar(2000), observaciones?.trim() || null)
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
                await transaction.rollback();

                return res.status(404).json({
                    mensaje: "No se encontró el activo que deseas actualizar."
                });
            }

            // ACTUALIZAR O INSERTAR DATOS TÉCNICOS
            const requestDetalle = new sql.Request(transaction);

            await requestDetalle
                .input("id_activo", sql.BigInt, idActivo)
                .input("tipo_equipo", sql.NVarChar(100), tipo_equipo?.trim() || null)
                .input("sistema_operativo", sql.NVarChar(150), sistema_operativo?.trim() || null)
                .input("procesador", sql.NVarChar(200), procesador?.trim() || null)
                .input("memoria_ram", sql.NVarChar(100), memoria_ram?.trim() || null)
                .input("almacenamiento", sql.NVarChar(150), almacenamiento?.trim() || null)
                .input("tamano_pantalla", sql.NVarChar(50), tamano_pantalla?.trim() || null)
                .input("resolucion", sql.NVarChar(100), resolucion?.trim() || null)
                .input("tipo_lectura_codigo", sql.NVarChar(100), tipo_lectura_codigo?.trim() || null)
                .input("tipo_conexion", sql.NVarChar(100), tipo_conexion?.trim() || null)
                .input("consumible", sql.NVarChar(100), consumible?.trim() || null)
                .input("tipo_impresion", sql.NVarChar(100), tipo_impresion?.trim() || null)
                .input("color", sql.NVarChar(50), color?.trim() || null)
                .input("imei", sql.NVarChar(50), imei?.trim() || null)
                .input("numero_telefonico", sql.NVarChar(30), numero_telefonico?.trim() || null)
                .input("conectividad_movil", sql.NVarChar(100), conectividad_movil?.trim() || null)
                .input("tipo_dispositivo_red", sql.NVarChar(100), tipo_dispositivo_red?.trim() || null)
                .input("numero_puertos", sql.Int,
                    numero_puertos === "" || numero_puertos == null
                        ? null
                        : Number(numero_puertos))
                .input("velocidad_puertos", sql.NVarChar(100), velocidad_puertos?.trim() || null)
                .input("tipo_conexion_red", sql.NVarChar(100), tipo_conexion_red?.trim() || null)
                .input("estandar_wifi", sql.NVarChar(100), estandar_wifi?.trim() || null)
                .input("firmware", sql.NVarChar(150), firmware?.trim() || null)
                .query(`
                    UPDATE dbo.SIS_DETALLE_TECNICO_ACTIVO
                    SET
                        tipo_equipo = @tipo_equipo,
                        sistema_operativo = @sistema_operativo,
                        procesador = @procesador,
                        memoria_ram = @memoria_ram,
                        almacenamiento = @almacenamiento,
                        tamano_pantalla = @tamano_pantalla,
                        resolucion = @resolucion,
                        tipo_lectura_codigo = @tipo_lectura_codigo,
                        tipo_conexion = @tipo_conexion,
                        consumible = @consumible,
                        tipo_impresion = @tipo_impresion,
                        color = @color,
                        imei = @imei,
                        numero_telefonico = @numero_telefonico,
                        conectividad_movil = @conectividad_movil,
                        tipo_dispositivo_red = @tipo_dispositivo_red,
                        numero_puertos = @numero_puertos,
                        velocidad_puertos = @velocidad_puertos,
                        tipo_conexion_red = @tipo_conexion_red,
                        estandar_wifi = @estandar_wifi,
                        firmware = @firmware
                    WHERE id_activo = @id_activo;

                    IF @@ROWCOUNT = 0
                    BEGIN
                        INSERT INTO dbo.SIS_DETALLE_TECNICO_ACTIVO (
                            id_activo,
                            tipo_equipo,
                            sistema_operativo,
                            procesador,
                            memoria_ram,
                            almacenamiento,
                            tamano_pantalla,
                            resolucion,
                            tipo_lectura_codigo,
                            tipo_conexion,
                            consumible,
                            tipo_impresion,
                            color,
                            imei,
                            numero_telefonico,
                            conectividad_movil,
                            tipo_dispositivo_red,
                            numero_puertos,
                            velocidad_puertos,
                            tipo_conexion_red,
                            estandar_wifi,
                            firmware
                        )
                        VALUES (
                            @id_activo,
                            @tipo_equipo,
                            @sistema_operativo,
                            @procesador,
                            @memoria_ram,
                            @almacenamiento,
                            @tamano_pantalla,
                            @resolucion,
                            @tipo_lectura_codigo,
                            @tipo_conexion,
                            @consumible,
                            @tipo_impresion,
                            @color,
                            @imei,
                            @numero_telefonico,
                            @conectividad_movil,
                            @tipo_dispositivo_red,
                            @numero_puertos,
                            @velocidad_puertos,
                            @tipo_conexion_red,
                            @estandar_wifi,
                            @firmware
                        );
                    END;
                `);

            await transaction.commit();

            res.json({
                mensaje: "Activo y datos técnicos actualizados correctamente."
            });

        } catch (error) {
            await transaction.rollback();
            throw error;
        }

    } catch (error) {
        console.error("Error al actualizar activo:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar el activo en SQL Server."
        });
    }
});

// ACTUALIZAR SOLAMENTE EL ESTADO DE UN ACTIVO
router.patch("/:id/estado", async (req, res) => {
    let transaction;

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

        if (estado_activo === "Baja" && !String(motivo_baja || "").trim()) {
            return res.status(400).json({
                mensaje: "Debes proporcionar el motivo de la baja."
            });
        }

        const pool = await sql.connect();

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        // Consultar el activo y su estado actual.
        const activo = await new sql.Request(transaction)
            .input("id_activo", sql.BigInt, idActivo)
            .query(`
                SELECT
                    a.id_activo,
                    a.numero_inventario,
                    e.nombre AS estado_actual
                FROM dbo.SIS_ACTIVO a WITH (UPDLOCK, HOLDLOCK)
                INNER JOIN dbo.CAT_ESTADO_ACTIVO e
                    ON e.id_estado_activo = a.id_estado_activo
                WHERE a.id_activo = @id_activo;
            `);

        if (!activo.recordset.length) {
            await transaction.rollback();
            return res.status(404).json({
                mensaje: "No se encontró el activo."
            });
        }

        const estadoAnterior = activo.recordset[0].estado_actual;

        if (estado_activo === "Baja" && estadoAnterior === "Baja") {
            await transaction.rollback();
            return res.status(409).json({
                mensaje: "El activo ya se encuentra dado de baja."
            });
        }

        // Consultar el estado solicitado.
        const estado = await new sql.Request(transaction)
            .input("nombre", sql.NVarChar(100), estado_activo)
            .query(`
                SELECT id_estado_activo
                FROM dbo.CAT_ESTADO_ACTIVO
                WHERE nombre = @nombre
                  AND habilitado = 1;
            `);

        if (!estado.recordset.length) {
            await transaction.rollback();
            return res.status(404).json({
                mensaje: "No se encontró el estado solicitado."
            });
        }

        // Si es una baja, localizar el tipo de evento correspondiente.
        let tipoEventoBaja = null;

        if (estado_activo === "Baja") {
            tipoEventoBaja = await new sql.Request(transaction)
                .query(`
                    SELECT TOP (1) id_tipo_evento
                    FROM dbo.CAT_TIPO_EVENTO
                    WHERE habilitado = 1
                      AND nombre = N'Baja de activo';
                `);

            if (!tipoEventoBaja.recordset.length) {
                throw new Error(
                    "No existe el tipo de evento habilitado 'Baja de activo' en CAT_TIPO_EVENTO."
                );
            }
        }

        // Actualizar el activo.
        await new sql.Request(transaction)
            .input("id_activo", sql.BigInt, idActivo)
            .input(
                "id_estado_activo",
                sql.BigInt,
                estado.recordset[0].id_estado_activo
            )
            .input(
                "fecha_baja",
                sql.Date,
                estado_activo === "Baja" ? (fecha_baja || new Date()) : null
            )
            .input(
                "motivo_baja",
                sql.NVarChar(500),
                estado_activo === "Baja" ? String(motivo_baja).trim() : null
            )
            .input(
                "id_usuario_actualizacion",
                sql.BigInt,
                req.usuario.id_usuario
            )
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET
                    id_estado_activo = @id_estado_activo,
                    fecha_baja = CASE
                        WHEN @fecha_baja IS NOT NULL THEN @fecha_baja
                        ELSE fecha_baja
                    END,
                    motivo_baja = CASE
                        WHEN @motivo_baja IS NOT NULL THEN @motivo_baja
                        ELSE motivo_baja
                    END,
                    id_usuario_actualizacion = @id_usuario_actualizacion,
                    fecha_actualizacion = SYSDATETIME()
                WHERE id_activo = @id_activo;
            `);

        // Registrar la baja en el Kardex.
        if (estado_activo === "Baja") {
            const motivo = String(motivo_baja).trim();

            await new sql.Request(transaction)
                .input("idActivo", sql.BigInt, idActivo)
                .input(
                    "idTipoEvento",
                    sql.BigInt,
                    tipoEventoBaja.recordset[0].id_tipo_evento
                )
                .input("idUsuario", sql.BigInt, req.usuario.id_usuario)
                .input("fechaEvento", sql.DateTime2, new Date())
                .input(
                    "descripcion",
                    sql.NVarChar(1000),
                    `Baja del activo ${activo.recordset[0].numero_inventario}`
                )
                .input("estadoAnterior", sql.NVarChar(50), estadoAnterior)
                .input("estadoNuevo", sql.NVarChar(50), "Baja")
                .input(
                    "observaciones",
                    sql.NVarChar(1000),
                    `Motivo de baja: ${motivo}`
                )
                .query(`
                    INSERT INTO dbo.SIS_EVENTO_ACTIVO (
                        id_activo,
                        id_tipo_evento,
                        id_usuario,
                        fecha_evento,
                        descripcion,
                        estado_anterior,
                        estado_nuevo,
                        observaciones
                    )
                    VALUES (
                        @idActivo,
                        @idTipoEvento,
                        @idUsuario,
                        @fechaEvento,
                        @descripcion,
                        @estadoAnterior,
                        @estadoNuevo,
                        @observaciones
                    );
                `);
        }

        await transaction.commit();

        return res.json({
            mensaje: estado_activo === "Baja"
                ? "Activo dado de baja y movimiento registrado en Kardex correctamente."
                : "Estado del activo actualizado correctamente."
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error("Error al revertir la transacción:", errorRollback);
            }
        }

        console.error("Error al actualizar estado del activo:", error);

        return res.status(500).json({
            mensaje: "Error al actualizar el estado del activo.",
            detalle: error.message
        });
    }
});
module.exports = router;