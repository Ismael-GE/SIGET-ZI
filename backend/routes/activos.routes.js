const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// TIPOS DE EVENTO DEL CATÁLOGO
const EVENTOS = {
    ALTA: 1,
    ACTUALIZACION: 18,
    CAMBIO_ESTADO: 19,
    BAJA: 10
};

// ESTRUCTURA REAL DE LAS CARACTERÍSTICAS TÉCNICAS EN SQL SERVER
const CAMPOS_TECNICOS = {
    tipo_equipo: { etiqueta: "Tipo de equipo", longitud: 200 },
    sistema_operativo: { etiqueta: "Sistema operativo", longitud: 300 },
    procesador: { etiqueta: "Procesador", longitud: 400 },
    memoria_ram: { etiqueta: "Memoria RAM", longitud: 200 },
    almacenamiento: { etiqueta: "Almacenamiento", longitud: 300 },
    tamano_pantalla: { etiqueta: "Tamaño de pantalla", longitud: 100 },
    resolucion: { etiqueta: "Resolución", longitud: 200 },
    tipo_lectura_codigo: { etiqueta: "Tipo de lectura de código", longitud: 200 },
    tipo_conexion: { etiqueta: "Tipo de conexión", longitud: 200 },
    consumible: { etiqueta: "Consumible", longitud: 200 },
    tipo_impresion: { etiqueta: "Tipo de impresión", longitud: 200 },
    color: { etiqueta: "Color", longitud: 100 },
    imei: { etiqueta: "IMEI", longitud: 100 },
    numero_telefonico: { etiqueta: "Número telefónico", longitud: 60 },
    conectividad_movil: { etiqueta: "Conectividad móvil", longitud: 200 },
    tipo_dispositivo_red: { etiqueta: "Tipo de dispositivo de red", longitud: 200 },
    numero_puertos: { etiqueta: "Número de puertos", tipo: "int" },
    velocidad_puertos: { etiqueta: "Velocidad de puertos", longitud: 200 },
    tipo_conexion_red: { etiqueta: "Tipo de conexión de red", longitud: 200 },
    estandar_wifi: { etiqueta: "Estándar Wi-Fi", longitud: 200 },
    firmware: { etiqueta: "Firmware", longitud: 300 },
    direccion_ip: { etiqueta: "Dirección IP", longitud: 90 },
    direccion_mac: { etiqueta: "Dirección MAC", longitud: 34 }
};

// NORMALIZAR VALORES TÉCNICOS RECIBIDOS
function obtenerTecnicos(datos = {}) {
    const tecnicos = {};

    for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
        const valor = datos[campo];

        if (configuracion.tipo === "int") {
            tecnicos[campo] =
                valor === "" || valor === null || valor === undefined
                    ? null
                    : Number(valor);
        } else {
            tecnicos[campo] =
                valor === null || valor === undefined || String(valor).trim() === ""
                    ? null
                    : String(valor).trim();
        }
    }

    return tecnicos;
}

// AGREGAR CARACTERÍSTICAS TÉCNICAS A UNA CONSULTA
function agregarParametrosTecnicos(request, tecnicos) {
    for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
        const tipoSQL = configuracion.tipo === "int"
            ? sql.Int
            : sql.NVarChar(configuracion.longitud);

        request.input(campo, tipoSQL, tecnicos[campo]);
    }

    return request;
}


// REGISTRAR MOVIMIENTO EN KARDEX
async function registrarEvento(transaction, datos) {
    const {
        idActivo,
        idTipoEvento,
        idUsuario,
        descripcion,
        estadoAnterior = null,
        estadoNuevo = null,
        observaciones = null
    } = datos;

    await new sql.Request(transaction)
        .input("idActivo", sql.BigInt, idActivo)
        .input("idTipoEvento", sql.BigInt, idTipoEvento)
        .input("idUsuario", sql.BigInt, idUsuario)
        .input("descripcion", sql.NVarChar(1000), descripcion)
        .input("estadoAnterior", sql.NVarChar(50), estadoAnterior)
        .input("estadoNuevo", sql.NVarChar(50), estadoNuevo)
        .input("observaciones", sql.NVarChar(1000), observaciones)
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
                SYSDATETIME(),
                @descripcion,
                @estadoAnterior,
                @estadoNuevo,
                @observaciones
            );
        `);
}


// NORMALIZAR VALORES PARA COMPARAR CAMBIOS
function normalizar(valor) {
    if (valor === null || valor === undefined || valor === "") {
        return null;
    }

    if (valor instanceof Date) {
        return valor.toISOString().slice(0, 10);
    }

    if (typeof valor === "string") {
        const texto = valor.trim();

        if (/^\d{4}-\d{2}-\d{2}T/.test(texto)) {
            return texto.slice(0, 10);
        }

        return texto === "" ? null : texto;
    }

    return valor;
}

function cambio(anterior, nuevo) {
    return normalizar(anterior) !== normalizar(nuevo);
}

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

        return res.json({
            mensaje: "Catálogos consultados correctamente",
            tipos: tipos.recordset,
            estados: estados.recordset
        });

    } catch (error) {
        console.error("Error al consultar catálogos:", error.message);

        return res.status(500).json({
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
                d.firmware,
                d.direccion_ip,
                d.direccion_mac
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

        return res.json({
            mensaje: "Activos consultados correctamente",
            activos: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar activos:", error.message);

        return res.status(500).json({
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
            motivo_baja
        } = req.body;

        const tecnicos = obtenerTecnicos(req.body);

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

        if (
            tecnicos.numero_puertos !== null &&
            (!Number.isSafeInteger(tecnicos.numero_puertos) ||
                tecnicos.numero_puertos < 0)
        ) {
            return res.status(400).json({
                mensaje: "El número de puertos debe ser un número entero válido."
            });
        }

        const pool = await sql.connect();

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

        const tx = new sql.Transaction(pool);
        await tx.begin();

        try {
            const resultado = await new sql.Request(tx)
                .input("id_tipo_activo", sql.BigInt, idTipo)
                .input("id_estado_activo", sql.BigInt, idEstado)
                .input("id_proveedor_adquisicion", sql.BigInt, idProveedor)
                .input("id_usuario_registro", sql.BigInt, idUsuario)
                .input("numero_inventario", sql.NVarChar(100), numero_inventario.trim())
                .input("numero_serie", sql.NVarChar(200), numero_serie?.trim() || null)
                .input("marca", sql.NVarChar(200), marca?.trim() || null)
                .input("modelo", sql.NVarChar(200), modelo?.trim() || null)
                .input("fecha_adquisicion", sql.Date, fecha_adquisicion || null)
                .input("numero_factura", sql.NVarChar(200), numero_factura?.trim() || null)
                .input("numero_orden_compra", sql.NVarChar(200), numero_orden_compra?.trim() || null)
                .input("fecha_baja", sql.Date, fecha_baja || null)
                .input("observaciones", sql.NVarChar(2000), observaciones?.trim() || null)
                .input(
                    "costo_adquisicion",
                    sql.Decimal(18, 2),
                    costo_adquisicion === "" || costo_adquisicion == null
                        ? null
                        : Number(costo_adquisicion)
                )
                .input("moneda", sql.Char(3), moneda?.trim() || null)
                .input("motivo_baja", sql.NVarChar(1000), motivo_baja?.trim() || null)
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

            const solicitudTecnica = new sql.Request(tx)
                .input("id_activo", sql.BigInt, idActivoNuevo);

            agregarParametrosTecnicos(solicitudTecnica, tecnicos);

            await solicitudTecnica.query(`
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
                    firmware,
                    direccion_ip,
                    direccion_mac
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
                    @firmware,
                    @direccion_ip,
                    @direccion_mac
                );
            `);

            const estadoInicial = await new sql.Request(tx)
                .input("id_estado_activo", sql.BigInt, idEstado)
                .query(`
                    SELECT nombre
                    FROM dbo.CAT_ESTADO_ACTIVO
                    WHERE id_estado_activo = @id_estado_activo;
                `);

            if (!estadoInicial.recordset.length) {
                throw new Error("No se encontró el estado inicial del activo.");
            }

            await registrarEvento(tx, {
                idActivo: idActivoNuevo,
                idTipoEvento: EVENTOS.ALTA,
                idUsuario,
                descripcion: `Alta del activo ${numero_inventario.trim()}.`,
                estadoNuevo: estadoInicial.recordset[0].nombre,
                observaciones: observaciones?.trim() || "Registro inicial del activo."
            });

            await tx.commit();

            return res.status(201).json({
                mensaje: "Activo registrado correctamente.",
                id_activo: idActivoNuevo
            });

        } catch (error) {
            try {
                await tx.rollback();
            } catch (rollbackError) {
                console.error("Error al revertir registro:", rollbackError.message);
            }

            throw error;
        }

    } catch (error) {
        console.error("Error al registrar activo:", error.message);

        return res.status(500).json({
            mensaje: "Error al registrar el activo en SQL Server."
        });
    }
});