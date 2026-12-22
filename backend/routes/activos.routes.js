const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// TIPOS DE EVENTO DEL CAT├üLOGO
const EVENTOS = {
    ALTA: 1,
    ACTUALIZACION: 18,
    CAMBIO_ESTADO: 19,
    BAJA: 10
};

// ESTRUCTURA REAL DE LAS CARACTER├ìSTICAS T├ëCNICAS EN SQL SERVER
const CAMPOS_TECNICOS = {
    tipo_equipo: { etiqueta: "Tipo de equipo", longitud: 200 },
    sistema_operativo: { etiqueta: "Sistema operativo", longitud: 300 },
    procesador: { etiqueta: "Procesador", longitud: 400 },
    memoria_ram: { etiqueta: "Memoria RAM", longitud: 200 },
    almacenamiento: { etiqueta: "Almacenamiento", longitud: 300 },
    tamano_pantalla: { etiqueta: "Tama├▒o de pantalla", longitud: 100 },
    resolucion: { etiqueta: "Resoluci├│n", longitud: 200 },
    tipo_lectura_codigo: { etiqueta: "Tipo de lectura de c├│digo", longitud: 200 },
    tipo_conexion: { etiqueta: "Tipo de conexi├│n", longitud: 200 },
    consumible: { etiqueta: "Consumible", longitud: 200 },
    tipo_impresion: { etiqueta: "Tipo de impresi├│n", longitud: 200 },
    color: { etiqueta: "Color", longitud: 100 },
    imei: { etiqueta: "IMEI", longitud: 100 },
    numero_telefonico: { etiqueta: "N├║mero telef├│nico", longitud: 60 },
    conectividad_movil: { etiqueta: "Conectividad m├│vil", longitud: 200 },
    tipo_dispositivo_red: { etiqueta: "Tipo de dispositivo de red", longitud: 200 },
    numero_puertos: { etiqueta: "N├║mero de puertos", tipo: "int" },
    velocidad_puertos: { etiqueta: "Velocidad de puertos", longitud: 200 },
    tipo_conexion_red: { etiqueta: "Tipo de conexi├│n de red", longitud: 200 },
    estandar_wifi: { etiqueta: "Est├índar Wi-Fi", longitud: 200 },
    firmware: { etiqueta: "Firmware", longitud: 300 },
    direccion_ip: { etiqueta: "Direcci├│n IP", longitud: 45 },
    direccion_mac: { etiqueta: "Direcci├│n MAC", longitud: 17 }
};

// NORMALIZAR VALORES T├ëCNICOS RECIBIDOS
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

// AGREGAR CARACTER├ìSTICAS T├ëCNICAS A UNA CONSULTA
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

// CONSULTAR CAT├üLOGOS DE ACTIVOS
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
            mensaje: "Cat├ílogos consultados correctamente",
            tipos: tipos.recordset,
            estados: estados.recordset
        });

    } catch (error) {
        console.error("Error al consultar cat├ílogos:", error.message);

        return res.status(500).json({
            mensaje: "Error al consultar los cat├ílogos"
        });
    }
});

// CONSULTAR ACTIVOS Y SUS DATOS T├ëCNICOS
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
                mensaje: "Los identificadores proporcionados no son v├ílidos."
            });
        }

        if (
            tecnicos.numero_puertos !== null &&
            (!Number.isSafeInteger(tecnicos.numero_puertos) ||
                tecnicos.numero_puertos < 0)
        ) {
            return res.status(400).json({
                mensaje: "El n├║mero de puertos debe ser un n├║mero entero v├ílido."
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
                mensaje: "El usuario que registra el activo no existe o est├í inactivo."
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
                .input("numero_inventario", sql.NVarChar(50), numero_inventario.trim())
                .input("numero_serie", sql.NVarChar(100), numero_serie?.trim() || null)
                .input("marca", sql.NVarChar(100), marca?.trim() || null)
                .input("modelo", sql.NVarChar(100), modelo?.trim() || null)
                .input("fecha_adquisicion", sql.Date, fecha_adquisicion || null)
                .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
                .input("numero_orden_compra", sql.NVarChar(100), numero_orden_compra?.trim() || null)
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
                throw new Error("No se encontr├│ el estado inicial del activo.");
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

// ACTUALIZAR UN ACTIVO EXISTENTE
router.put("/:id", async (req, res) => {
    try {
        const idActivo = Number(req.params.id);

        if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
            return res.status(400).json({
                mensaje: "El identificador del activo no es v├ílido."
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
                mensaje: "Los identificadores proporcionados no son v├ílidos."
            });
        }

        if (
            tecnicos.numero_puertos !== null &&
            (!Number.isSafeInteger(tecnicos.numero_puertos) ||
                tecnicos.numero_puertos < 0)
        ) {
            return res.status(400).json({
                mensaje: "El n├║mero de puertos debe ser un n├║mero entero v├ílido."
            });
        }

        const pool = await sql.connect();
        const tx = new sql.Transaction(pool);
        await tx.begin();

        try {
            // CONSULTAR VALORES ANTERIORES CON BLOQUEO
            const anteriorResultado = await new sql.Request(tx)
                .input("id_activo", sql.BigInt, idActivo)
                .query(`
                    SELECT
                        a.*,
                        e.nombre AS estado_actual,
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
                    FROM dbo.SIS_ACTIVO a WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN dbo.CAT_ESTADO_ACTIVO e
                        ON e.id_estado_activo = a.id_estado_activo
                    LEFT JOIN dbo.SIS_DETALLE_TECNICO_ACTIVO d
                        ON d.id_activo = a.id_activo
                    WHERE a.id_activo = @id_activo;
                `);

            if (!anteriorResultado.recordset.length) {
                await tx.rollback();

                return res.status(404).json({
                    mensaje: "No se encontr├│ el activo que deseas actualizar."
                });
            }

            const anterior = anteriorResultado.recordset[0];

            const estadoResultado = await new sql.Request(tx)
                .input("id_estado_activo", sql.BigInt, idEstado)
                .query(`
                    SELECT nombre
                    FROM dbo.CAT_ESTADO_ACTIVO
                    WHERE id_estado_activo = @id_estado_activo
                      AND habilitado = 1;
                `);

            if (!estadoResultado.recordset.length) {
                throw new Error("El estado solicitado no existe o est├í deshabilitado.");
            }

            const estadoNuevo = estadoResultado.recordset[0].nombre;

            const generales = {
                id_tipo_activo: idTipo,
                id_estado_activo: idEstado,
                id_proveedor_adquisicion: idProveedor,
                numero_inventario: numero_inventario.trim(),
                numero_serie: numero_serie?.trim() || null,
                marca: marca?.trim() || null,
                modelo: modelo?.trim() || null,
                fecha_adquisicion: fecha_adquisicion || null,
                costo_adquisicion:
                    costo_adquisicion === "" || costo_adquisicion == null
                        ? null
                        : Number(costo_adquisicion),
                moneda: moneda?.trim() || null,
                numero_factura: numero_factura?.trim() || null,
                numero_orden_compra: numero_orden_compra?.trim() || null,
                fecha_baja: fecha_baja || null,
                motivo_baja: motivo_baja?.trim() || null,
                observaciones: observaciones?.trim() || null
            };

            const camposGenerales = {
                id_tipo_activo: "Tipo de activo",
                id_proveedor_adquisicion: "Proveedor de adquisici├│n",
                numero_inventario: "N├║mero de inventario",
                numero_serie: "N├║mero de serie",
                marca: "Marca",
                modelo: "Modelo",
                fecha_adquisicion: "Fecha de adquisici├│n",
                costo_adquisicion: "Costo de adquisici├│n",
                moneda: "Moneda",
                numero_factura: "N├║mero de factura",
                numero_orden_compra: "Orden de compra",
                fecha_baja: "Fecha de baja",
                motivo_baja: "Motivo de baja",
                observaciones: "Observaciones"
            };

            const cambios = [];

            for (const [campo, etiqueta] of Object.entries(camposGenerales)) {
                if (cambio(anterior[campo], generales[campo])) {
                    cambios.push(etiqueta);
                }
            }

            for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
                if (cambio(anterior[campo], tecnicos[campo])) {
                    cambios.push(configuracion.etiqueta);
                }
            }

            const cambioEstado = Number(anterior.id_estado_activo) !== idEstado;

            // ACTUALIZAR DATOS GENERALES
            await new sql.Request(tx)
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
                .input("costo_adquisicion", sql.Decimal(18, 2), generales.costo_adquisicion)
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
                `);

            // ACTUALIZAR O INSERTAR CARACTER├ìSTICAS T├ëCNICAS
            const solicitudTecnica = new sql.Request(tx)
                .input("id_activo", sql.BigInt, idActivo);

            agregarParametrosTecnicos(solicitudTecnica, tecnicos);

            await solicitudTecnica.query(`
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
                    firmware = @firmware,
                    direccion_ip = @direccion_ip,
                    direccion_mac = @direccion_mac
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
                END;
            `);

            // EVENTO POR CAMBIOS DE INFORMACI├ôN
            if (cambios.length > 0) {
                await registrarEvento(tx, {
                    idActivo,
                    idTipoEvento: EVENTOS.ACTUALIZACION,
                    idUsuario,
                    descripcion: `Actualizaci├│n de datos del activo ${numero_inventario.trim()}.`,
                    estadoAnterior: anterior.estado_actual,
                    estadoNuevo,
                    observaciones: `Campos modificados: ${cambios.join(", ")}.`
                });
            }

            // EVENTO POR CAMBIO DE ESTADO
            if (cambioEstado) {
                const esBaja = estadoNuevo === "Baja";

                await registrarEvento(tx, {
                    idActivo,
                    idTipoEvento: esBaja
                        ? EVENTOS.BAJA
                        : EVENTOS.CAMBIO_ESTADO,
                    idUsuario,
                    descripcion: esBaja
                        ? `Baja del activo ${numero_inventario.trim()}.`
                        : `Cambio de estado del activo ${numero_inventario.trim()}.`,
                    estadoAnterior: anterior.estado_actual,
                    estadoNuevo,
                    observaciones: esBaja
                        ? `Motivo de baja: ${motivo_baja?.trim() || "No especificado"}`
                        : `Estado actualizado de ${anterior.estado_actual} a ${estadoNuevo}.`
                });
            }

            await tx.commit();

            return res.json({
                mensaje: "Activo y caracter├¡sticas t├®cnicas actualizados correctamente.",
                movimientos_registrados:
                    (cambios.length > 0 ? 1 : 0) + (cambioEstado ? 1 : 0)
            });

        } catch (error) {
            try {
                await tx.rollback();
            } catch (rollbackError) {
                console.error("Error al revertir actualizaci├│n:", rollbackError.message);
            }

            throw error;
        }

    } catch (error) {
        console.error("Error al actualizar activo:", error.message);

        return res.status(500).json({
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
                mensaje: "El identificador del activo no es v├ílido."
            });
        }

        if (!["Disponible", "En mantenimiento", "Baja"].includes(estado_activo)) {
            return res.status(400).json({
                mensaje: "El estado proporcionado no es v├ílido."
            });
        }

        if (estado_activo === "Baja" && !String(motivo_baja || "").trim()) {
            return res.status(400).json({
                mensaje: "Debes proporcionar el motivo de la baja."
            });
        }

        const idUsuario = Number(req.usuario.id_usuario);

        if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
            return res.status(401).json({
                mensaje: "No se pudo identificar al usuario que realiza la operaci├│n."
            });
        }

        const pool = await sql.connect();

        transaction = new sql.Transaction(pool);
        await transaction.begin();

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
                mensaje: "No se encontr├│ el activo."
            });
        }

        const datosActivo = activo.recordset[0];
        const estadoAnterior = datosActivo.estado_actual;

        if (estadoAnterior === estado_activo) {
            await transaction.rollback();

            return res.status(409).json({
                mensaje: "El activo ya se encuentra en ese estado. No se registr├│ ning├║n movimiento."
            });
        }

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
                mensaje: "No se encontr├│ el estado solicitado."
            });
        }

        await new sql.Request(transaction)
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_estado_activo", sql.BigInt, estado.recordset[0].id_estado_activo)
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
            .input("id_usuario_actualizacion", sql.BigInt, idUsuario)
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

        const esBaja = estado_activo === "Baja";

        await registrarEvento(transaction, {
            idActivo,
            idTipoEvento: esBaja
                ? EVENTOS.BAJA
                : EVENTOS.CAMBIO_ESTADO,
            idUsuario,
            descripcion: esBaja
                ? `Baja del activo ${datosActivo.numero_inventario}.`
                : `Cambio de estado del activo ${datosActivo.numero_inventario}.`,
            estadoAnterior,
            estadoNuevo: estado_activo,
            observaciones: esBaja
                ? `Motivo de baja: ${String(motivo_baja).trim()}`
                : `Estado actualizado de ${estadoAnterior} a ${estado_activo}.`
        });

        await transaction.commit();

        return res.json({
            mensaje: esBaja
                ? "Activo dado de baja y movimiento registrado en Kardex correctamente."
                : "Estado actualizado y movimiento registrado en Kardex correctamente."
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error("Error al revertir la transacci├│n:", errorRollback.message);
            }
        }

        console.error("Error al actualizar estado del activo:", error);

        return res.status(500).json({
            mensaje: "Error al actualizar el estado del activo."
        });
    }
});

module.exports = router;
