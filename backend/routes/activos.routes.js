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

// CARACTERÍSTICAS TÉCNICAS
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

// NORMALIZAR CARACTERÍSTICAS TÉCNICAS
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

// AGREGAR PARÁMETROS TÉCNICOS
function agregarParametrosTecnicos(request, tecnicos) {
    for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
        const tipoSQL = configuracion.tipo === "int"
            ? sql.Int
            : sql.NVarChar(configuracion.longitud);

        request.input(campo, tipoSQL, tecnicos[campo]);
    }

    return request;
}

// VALIDAR FECHAS ISO
function validarFechaISO(valor) {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        return false;
    }

    const [anio, mes, dia] = valor.split("-").map(Number);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));

    return (
        fecha.getUTCFullYear() === anio &&
        fecha.getUTCMonth() === mes - 1 &&
        fecha.getUTCDate() === dia
    );
}

// VALIDAR IDENTIFICADOR
function identificadorValido(valor) {
    const numero = Number(valor);
    return Number.isSafeInteger(numero) && numero > 0;
}

// VALIDAR USUARIO ACTIVO
async function validarUsuarioActivo(transaction, idUsuario) {
    const resultado = await new sql.Request(transaction)
        .input("id_usuario", sql.BigInt, idUsuario)
        .query(`
            SELECT id_usuario
            FROM dbo.SIS_USUARIO
            WHERE id_usuario = @id_usuario
              AND estado_usuario = N'Activo';
        `);

    return resultado.recordset.length > 0;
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
        valorAnterior = null,
        valorNuevo = null,
        observaciones = null
    } = datos;

    await new sql.Request(transaction)
        .input("idActivo", sql.BigInt, idActivo)
        .input("idTipoEvento", sql.BigInt, idTipoEvento)
        .input("idUsuario", sql.BigInt, idUsuario)
        .input("descripcion", sql.NVarChar(1000), descripcion)
        .input("estadoAnterior", sql.NVarChar(50), estadoAnterior)
        .input("estadoNuevo", sql.NVarChar(50), estadoNuevo)
        .input("valorAnterior", sql.NVarChar(500), valorAnterior)
        .input("valorNuevo", sql.NVarChar(500), valorNuevo)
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
                valor_anterior,
                valor_nuevo,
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
                @valorAnterior,
                @valorNuevo,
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

// CONSULTAR CATÁLOGOS
router.get("/catalogos", async (req, res) => {
    try {
        const pool = await sql.connect();

        const tipos = await pool.request().query(`
            SELECT id_tipo_activo, categoria, habilitado
            FROM dbo.CAT_TIPO_ACTIVO
            WHERE habilitado = 1
            ORDER BY categoria;
        `);

        const estados = await pool.request().query(`
            SELECT id_estado_activo, nombre, habilitado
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

// REGISTRAR UN ACTIVO Y, SI CORRESPONDE, SU ASIGNACIÓN INICIAL
router.post("/", async (req, res) => {
    let tx;

    try {
        const body = req.body || {};
        const idTipo = Number(body.id_tipo_activo);
        const idEstado = Number(body.id_estado_activo);
        const idUsuario = Number(req.usuario?.id_usuario);
        const idProveedor = body.id_proveedor_adquisicion
            ? Number(body.id_proveedor_adquisicion)
            : null;
        const numeroInventario = String(body.numero_inventario || "").trim();
        const tecnicos = obtenerTecnicos(body);
        const asignacionInicial = body.asignacion_inicial || null;

        if (!identificadorValido(idTipo) || !identificadorValido(idEstado) || !numeroInventario) {
            return res.status(400).json({
                mensaje: "Completa la clasificación, el estado inicial y el número de inventario."
            });
        }

        if (!identificadorValido(idUsuario)) {
            return res.status(401).json({
                mensaje: "No se pudo identificar al usuario que registra el activo."
            });
        }

        if (idProveedor !== null && !identificadorValido(idProveedor)) {
            return res.status(400).json({
                mensaje: "El proveedor seleccionado no es válido."
            });
        }

        if (body.fecha_adquisicion && !validarFechaISO(String(body.fecha_adquisicion).slice(0, 10))) {
            return res.status(400).json({
                mensaje: "La fecha de adquisición no es válida."
            });
        }

        if (
            body.costo_adquisicion !== "" &&
            body.costo_adquisicion != null &&
            (!Number.isFinite(Number(body.costo_adquisicion)) ||
                Number(body.costo_adquisicion) < 0)
        ) {
            return res.status(400).json({
                mensaje: "El costo de adquisición debe ser un número mayor o igual a cero."
            });
        }

        if (
            tecnicos.numero_puertos !== null &&
            (!Number.isSafeInteger(tecnicos.numero_puertos) || tecnicos.numero_puertos < 0)
        ) {
            return res.status(400).json({
                mensaje: "El número de puertos debe ser un entero mayor o igual a cero."
            });
        }

        const pool = await sql.connect();
        tx = new sql.Transaction(pool);
        await tx.begin();

        if (!(await validarUsuarioActivo(tx, idUsuario))) {
            throw Object.assign(
                new Error("El usuario que registra el activo no existe o está inactivo."),
                { statusCode: 401 }
            );
        }

        const tipoResultado = await new sql.Request(tx)
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .query(`
                SELECT id_tipo_activo, categoria
                FROM dbo.CAT_TIPO_ACTIVO
                WHERE id_tipo_activo = @id_tipo_activo
                  AND habilitado = 1;
            `);

        if (!tipoResultado.recordset.length) {
            throw Object.assign(
                new Error("La clasificación seleccionada no existe o está deshabilitada."),
                { statusCode: 400 }
            );
        }

        const categoria = String(tipoResultado.recordset[0].categoria || "").toLowerCase();

        if (/software|licencia/.test(categoria)) {
            throw Object.assign(
                new Error("Software y licencias deben registrarse en su módulo correspondiente."),
                { statusCode: 400 }
            );
        }

        const estadoResultado = await new sql.Request(tx)
            .input("id_estado_activo", sql.BigInt, idEstado)
            .query(`
                SELECT id_estado_activo, nombre
                FROM dbo.CAT_ESTADO_ACTIVO
                WHERE id_estado_activo = @id_estado_activo
                  AND habilitado = 1;
            `);

        if (!estadoResultado.recordset.length) {
            throw Object.assign(
                new Error("El estado seleccionado no existe o está deshabilitado."),
                { statusCode: 400 }
            );
        }

        const estadoNombre = String(estadoResultado.recordset[0].nombre || "").trim();
        const estadoNormalizado = estadoNombre.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const esDisponible = estadoNormalizado === "disponible";
        const esAsignado = estadoNormalizado === "asignado";

        if (!esDisponible && !esAsignado) {
            throw Object.assign(
                new Error("Al registrar un activo, el estado inicial solo puede ser Disponible o Asignado."),
                { statusCode: 400 }
            );
        }

        if (esAsignado && (!asignacionInicial || typeof asignacionInicial !== "object")) {
            throw Object.assign(
                new Error("Para registrar el activo como Asignado debes seleccionar un colaborador activo."),
                { statusCode: 400 }
            );
        }

        if (esDisponible && asignacionInicial) {
            throw Object.assign(
                new Error("Un activo Disponible no debe incluir datos de asignación inicial."),
                { statusCode: 400 }
            );
        }

        const duplicado = await new sql.Request(tx)
            .input("numero_inventario", sql.NVarChar(100), numeroInventario)
            .query(`
                SELECT TOP (1) id_activo
                FROM dbo.SIS_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                WHERE numero_inventario = @numero_inventario;
            `);

        if (duplicado.recordset.length) {
            throw Object.assign(
                new Error("El número de inventario ya está registrado."),
                { statusCode: 409 }
            );
        }

        const numeroSerie = String(body.numero_serie || "").trim() || null;

        if (numeroSerie) {
            const serieDuplicada = await new sql.Request(tx)
                .input("numero_serie", sql.NVarChar(200), numeroSerie)
                .query(`
                    SELECT TOP (1) id_activo
                    FROM dbo.SIS_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                    WHERE numero_serie = @numero_serie;
                `);

            if (serieDuplicada.recordset.length) {
                throw Object.assign(
                    new Error("El número de serie ya está registrado."),
                    { statusCode: 409 }
                );
            }
        }

        let datosAsignacion = null;

        if (esAsignado) {
            const idColaborador = Number(asignacionInicial.id_colaborador);
            const fechaAsignacion = String(asignacionInicial.fecha_asignacion || "").slice(0, 10);

            if (!identificadorValido(idColaborador) || !validarFechaISO(fechaAsignacion)) {
                throw Object.assign(
                    new Error("Selecciona un colaborador y una fecha de asignación válida."),
                    { statusCode: 400 }
                );
            }

            const hoy = new Date();
            const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

            if (fechaAsignacion > hoyISO) {
                throw Object.assign(
                    new Error("La fecha de asignación no puede ser futura."),
                    { statusCode: 400 }
                );
            }

            const colaborador = await new sql.Request(tx)
                .input("id_colaborador", sql.BigInt, idColaborador)
                .query(`
                    SELECT
                        c.id_colaborador,
                        c.id_departamento,
                        CONCAT(c.nombre, N' ', c.apellidos) AS nombre_completo,
                        d.nombre AS departamento
                    FROM dbo.SIS_COLABORADOR AS c
                    INNER JOIN dbo.CAT_DEPARTAMENTO AS d
                        ON d.id_departamento = c.id_departamento
                    WHERE c.id_colaborador = @id_colaborador
                      AND c.estado_colaborador = N'Activo';
                `);

            if (!colaborador.recordset.length || !identificadorValido(colaborador.recordset[0].id_departamento)) {
                throw Object.assign(
                    new Error("El colaborador no existe, está inactivo o no tiene departamento asignado."),
                    { statusCode: 400 }
                );
            }

            const idDepartamento = Number(colaborador.recordset[0].id_departamento);

            if (
                asignacionInicial.id_departamento &&
                Number(asignacionInicial.id_departamento) !== idDepartamento
            ) {
                throw Object.assign(
                    new Error("El departamento enviado no coincide con el departamento registrado del colaborador."),
                    { statusCode: 400 }
                );
            }

            datosAsignacion = {
                id_colaborador: idColaborador,
                id_departamento: idDepartamento,
                nombre_colaborador: colaborador.recordset[0].nombre_completo,
                departamento: colaborador.recordset[0].departamento,
                fecha_asignacion: new Date(`${fechaAsignacion}T00:00:00`),
                observaciones: String(asignacionInicial.observaciones_asignacion || "").trim() || null
            };
        }

        const resultado = await new sql.Request(tx)
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .input("id_estado_activo", sql.BigInt, idEstado)
            .input("id_proveedor_adquisicion", sql.BigInt, idProveedor)
            .input("id_usuario_registro", sql.BigInt, idUsuario)
            .input("numero_inventario", sql.NVarChar(100), numeroInventario)
            .input("numero_serie", sql.NVarChar(200), numeroSerie)
            .input("marca", sql.NVarChar(200), String(body.marca || "").trim() || null)
            .input("modelo", sql.NVarChar(200), String(body.modelo || "").trim() || null)
            .input("fecha_adquisicion", sql.Date, body.fecha_adquisicion || null)
            .input("numero_factura", sql.NVarChar(100), String(body.numero_factura || "").trim() || null)
            .input("numero_orden_compra", sql.NVarChar(100), String(body.numero_orden_compra || "").trim() || null)
            .input("observaciones", sql.NVarChar(2000), String(body.observaciones || "").trim() || null)
            .input(
                "costo_adquisicion",
                sql.Decimal(18, 2),
                body.costo_adquisicion === "" || body.costo_adquisicion == null
                    ? null
                    : Number(body.costo_adquisicion)
            )
            .input("moneda", sql.Char(3), String(body.moneda || "MXN").trim())
            .query(`
                INSERT INTO dbo.SIS_ACTIVO (
                    id_tipo_activo, id_estado_activo, id_proveedor_adquisicion,
                    id_usuario_registro, numero_inventario, numero_serie, marca,
                    modelo, fecha_adquisicion, numero_factura, numero_orden_compra,
                    observaciones, costo_adquisicion, moneda
                )
                OUTPUT INSERTED.id_activo
                VALUES (
                    @id_tipo_activo, @id_estado_activo, @id_proveedor_adquisicion,
                    @id_usuario_registro, @numero_inventario, @numero_serie, @marca,
                    @modelo, @fecha_adquisicion, @numero_factura, @numero_orden_compra,
                    @observaciones, @costo_adquisicion, @moneda
                );
            `);

        const idActivoNuevo = Number(resultado.recordset[0].id_activo);
        const solicitudTecnica = new sql.Request(tx)
            .input("id_activo", sql.BigInt, idActivoNuevo);

        agregarParametrosTecnicos(solicitudTecnica, tecnicos);

        await solicitudTecnica.query(`
            INSERT INTO dbo.SIS_DETALLE_TECNICO_ACTIVO (
                id_activo, tipo_equipo, sistema_operativo, procesador, memoria_ram,
                almacenamiento, tamano_pantalla, resolucion, tipo_lectura_codigo,
                tipo_conexion, consumible, tipo_impresion, color, imei,
                numero_telefonico, conectividad_movil, tipo_dispositivo_red,
                numero_puertos, velocidad_puertos, tipo_conexion_red, estandar_wifi,
                firmware, direccion_ip, direccion_mac
            )
            VALUES (
                @id_activo, @tipo_equipo, @sistema_operativo, @procesador, @memoria_ram,
                @almacenamiento, @tamano_pantalla, @resolucion, @tipo_lectura_codigo,
                @tipo_conexion, @consumible, @tipo_impresion, @color, @imei,
                @numero_telefonico, @conectividad_movil, @tipo_dispositivo_red,
                @numero_puertos, @velocidad_puertos, @tipo_conexion_red, @estandar_wifi,
                @firmware, @direccion_ip, @direccion_mac
            );
        `);

        await registrarEvento(tx, {
            idActivo: idActivoNuevo,
            idTipoEvento: EVENTOS.ALTA,
            idUsuario,
            descripcion: `Alta del activo ${numeroInventario}.`,
            estadoNuevo: estadoNombre,
            valorAnterior: "No registrado",
            valorNuevo: `Activo registrado — estado inicial: ${estadoNombre}`,
            observaciones: String(body.observaciones || "").trim() || "Registro inicial del activo."
        });

        let idAsignacion = null;

        if (datosAsignacion) {
            const tipoEventoAsignacion = await new sql.Request(tx)
                .query(`
                    SELECT TOP (1) id_tipo_evento
                    FROM dbo.CAT_TIPO_EVENTO
                    WHERE habilitado = 1
                      AND (nombre = N'Asignación' OR nombre LIKE N'%asign%')
                    ORDER BY CASE WHEN nombre = N'Asignación' THEN 0 ELSE 1 END, nombre;
                `);

            if (!tipoEventoAsignacion.recordset.length) {
                throw Object.assign(
                    new Error("No existe un tipo de evento de Asignación habilitado en el catálogo. No se completó el alta."),
                    { statusCode: 409 }
                );
            }

            const registroAsignacion = await new sql.Request(tx)
                .input("id_activo", sql.BigInt, idActivoNuevo)
                .input("id_colaborador", sql.BigInt, datosAsignacion.id_colaborador)
                .input("id_departamento", sql.BigInt, datosAsignacion.id_departamento)
                .input("id_usuario_entrega", sql.BigInt, idUsuario)
                .input("fecha_asignacion", sql.DateTime2, datosAsignacion.fecha_asignacion)
                .input("condicion_entrega", sql.NVarChar(500), null)
                .query(`
                    INSERT INTO dbo.SIS_ASIGNACION_ACTIVO (
                        id_activo, id_colaborador, id_departamento,
                        id_usuario_entrega, fecha_asignacion, tipo_asignacion,
                        estado_asignacion, condicion_entrega
                    )
                    OUTPUT INSERTED.id_asignacion
                    VALUES (
                        @id_activo, @id_colaborador, @id_departamento,
                        @id_usuario_entrega, @fecha_asignacion, N'Asignación',
                        N'Activa', @condicion_entrega
                    );
                `);

            idAsignacion = Number(registroAsignacion.recordset[0].id_asignacion);

            await registrarEvento(tx, {
                idActivo: idActivoNuevo,
                idTipoEvento: Number(tipoEventoAsignacion.recordset[0].id_tipo_evento),
                idUsuario,
                descripcion: `Asignación inicial del activo ${numeroInventario}.`,
                estadoAnterior: "Disponible",
                estadoNuevo: "Asignado",
                valorAnterior: "Sin responsable",
                valorNuevo: `${datosAsignacion.nombre_colaborador} — ${datosAsignacion.departamento}`,
                observaciones: [
                    `Asignación inicial a ${datosAsignacion.nombre_colaborador}, departamento ${datosAsignacion.departamento}.`,
                    datosAsignacion.observaciones
                ].filter(Boolean).join(" ")
            });
        }

        await tx.commit();

        return res.status(201).json({
            mensaje: datosAsignacion
                ? "Activo registrado y asignación inicial creada correctamente."
                : "Activo registrado correctamente.",
            id_activo: idActivoNuevo,
            id_asignacion: idAsignacion
        });

    } catch (error) {
        if (tx) {
            try {
                await tx.rollback();
            } catch (rollbackError) {
                console.error("Error al revertir alta de activo:", rollbackError.message);
            }
        }

        console.error("Error al registrar activo:", error.message);

        return res.status(error.statusCode || 500).json({
            mensaje: error.statusCode
                ? error.message
                : "Error al registrar el activo en SQL Server."
        });
    }
});

// ACTUALIZAR DATOS DE UN ACTIVO
// EL ESTADO SE MODIFICA EXCLUSIVAMENTE MEDIANTE EL ENDPOINT PATCH
router.put("/:id", async (req, res) => {
    let tx;

    try {
        const idActivo = Number(req.params.id);

        if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
            return res.status(400).json({
                mensaje: "El identificador del activo no es válido."
            });
        }

        const {
            id_tipo_activo,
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
            !identificadorValido(id_tipo_activo) ||
            !String(numero_inventario || "").trim()
        ) {
            return res.status(400).json({
                mensaje: "Completa los campos obligatorios del activo."
            });
        }

        const idTipo = Number(id_tipo_activo);
        const idProveedor = id_proveedor_adquisicion
            ? Number(id_proveedor_adquisicion)
            : null;
        const idUsuario = Number(req.usuario?.id_usuario);

        if (
            !identificadorValido(idUsuario) ||
            (idProveedor !== null && !identificadorValido(idProveedor))
        ) {
            return res.status(400).json({
                mensaje: "Los identificadores proporcionados no son válidos."
            });
        }

        if (
            fecha_adquisicion &&
            !validarFechaISO(String(fecha_adquisicion).slice(0, 10))
        ) {
            return res.status(400).json({
                mensaje: "La fecha de adquisición no es válida."
            });
        }

        if (
            costo_adquisicion !== "" &&
            costo_adquisicion !== null &&
            costo_adquisicion !== undefined &&
            (!Number.isFinite(Number(costo_adquisicion)) ||
                Number(costo_adquisicion) < 0)
        ) {
            return res.status(400).json({
                mensaje: "El costo de adquisición debe ser un número válido mayor o igual a cero."
            });
        }

        const pool = await sql.connect();

        tx = new sql.Transaction(pool);
        await tx.begin();

        if (!(await validarUsuarioActivo(tx, idUsuario))) {
            await tx.rollback();

            return res.status(401).json({
                mensaje: "El usuario que realiza la actualización no existe o está inactivo."
            });
        }

        const anteriorResultado = await new sql.Request(tx)
            .input("id_activo", sql.BigInt, idActivo)
            .query(`
                SELECT
                    a.*,
                    e.nombre AS estado_actual,
                    t.categoria AS tipo_activo_actual,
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
                INNER JOIN dbo.CAT_TIPO_ACTIVO t
                    ON t.id_tipo_activo = a.id_tipo_activo
                LEFT JOIN dbo.SIS_DETALLE_TECNICO_ACTIVO d
                    ON d.id_activo = a.id_activo
                WHERE a.id_activo = @id_activo;
            `);

        if (!anteriorResultado.recordset.length) {
            await tx.rollback();

            return res.status(404).json({
                mensaje: "No se encontró el activo que deseas actualizar."
            });
        }

        const anterior = anteriorResultado.recordset[0];

        // CONSULTAR EL NOMBRE DEL TIPO DE ACTIVO NUEVO
        const tipoNuevoResultado = await new sql.Request(tx)
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .query(`
                SELECT categoria
                FROM dbo.CAT_TIPO_ACTIVO
                WHERE id_tipo_activo = @id_tipo_activo
                  AND habilitado = 1;
            `);

        if (!tipoNuevoResultado.recordset.length) {
            await tx.rollback();

            return res.status(400).json({
                mensaje: "El tipo de activo seleccionado no existe o está deshabilitado."
            });
        }

        const tipoActivoNuevo = tipoNuevoResultado.recordset[0].categoria;

        // CONSERVAR LOS CAMPOS TÉCNICOS QUE NO LLEGARON EN LA SOLICITUD
        const tecnicos = {};

        for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
            if (Object.prototype.hasOwnProperty.call(req.body, campo)) {
                tecnicos[campo] = obtenerTecnicos({
                    [campo]: req.body[campo]
                })[campo];
            } else {
                tecnicos[campo] = anterior[campo] ?? null;
            }

            if (
                configuracion.tipo === "int" &&
                tecnicos[campo] !== null &&
                (!Number.isSafeInteger(tecnicos[campo]) || tecnicos[campo] < 0)
            ) {
                await tx.rollback();

                return res.status(400).json({
                    mensaje: "El número de puertos debe ser un número entero válido."
                });
            }
        }

        const estadoNuevo = anterior.estado_actual;

        const generales = {
            id_tipo_activo: idTipo,
            id_proveedor_adquisicion: idProveedor,
            numero_inventario: String(numero_inventario).trim(),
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
            id_proveedor_adquisicion: "Proveedor de adquisición",
            numero_inventario: "Número de inventario",
            numero_serie: "Número de serie",
            marca: "Marca",
            modelo: "Modelo",
            fecha_adquisicion: "Fecha de adquisición",
            costo_adquisicion: "Costo de adquisición",
            moneda: "Moneda",
            numero_factura: "Número de factura",
            numero_orden_compra: "Orden de compra",
            fecha_baja: "Fecha de baja",
            motivo_baja: "Motivo de baja",
            observaciones: "Observaciones"
        };

        const cambios = [];
        const valoresAnteriores = [];
        const valoresNuevos = [];

        const mostrarValor = (valor) =>
            valor === null || valor === undefined || valor === ""
                ? "Sin dato"
                : String(valor);

        for (const [campo, etiqueta] of Object.entries(camposGenerales)) {
            if (cambio(anterior[campo], generales[campo])) {
                cambios.push(etiqueta);

                const valorAnterior = campo === "id_tipo_activo"
                    ? anterior.tipo_activo_actual
                    : anterior[campo];

                const valorNuevo = campo === "id_tipo_activo"
                    ? tipoActivoNuevo
                    : generales[campo];

                valoresAnteriores.push(
                    `${etiqueta}: ${mostrarValor(valorAnterior)}`
                );

                valoresNuevos.push(
                    `${etiqueta}: ${mostrarValor(valorNuevo)}`
                );
            }
        }

        for (const [campo, configuracion] of Object.entries(CAMPOS_TECNICOS)) {
            if (cambio(anterior[campo], tecnicos[campo])) {
                cambios.push(configuracion.etiqueta);

                valoresAnteriores.push(
                    `${configuracion.etiqueta}: ${mostrarValor(anterior[campo])}`
                );

                valoresNuevos.push(
                    `${configuracion.etiqueta}: ${mostrarValor(tecnicos[campo])}`
                );
            }
        }

        await new sql.Request(tx)
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_usuario_actualizacion", sql.BigInt, idUsuario)
            .input("id_tipo_activo", sql.BigInt, idTipo)
            .input("id_proveedor_adquisicion", sql.BigInt, idProveedor)
            .input("numero_inventario", sql.NVarChar(100), generales.numero_inventario)
            .input("numero_serie", sql.NVarChar(200), generales.numero_serie)
            .input("marca", sql.NVarChar(200), generales.marca)
            .input("modelo", sql.NVarChar(200), generales.modelo)
            .input("fecha_adquisicion", sql.Date, generales.fecha_adquisicion)
            .input("costo_adquisicion", sql.Decimal(18, 2), generales.costo_adquisicion)
            .input("moneda", sql.Char(3), generales.moneda)
            .input("numero_factura", sql.NVarChar(100), generales.numero_factura)
            .input("numero_orden_compra", sql.NVarChar(100), generales.numero_orden_compra)
            .input("fecha_baja", sql.Date, generales.fecha_baja)
            .input("motivo_baja", sql.NVarChar(500), generales.motivo_baja)
            .input("observaciones", sql.NVarChar(2000), generales.observaciones)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET
                    id_tipo_activo = @id_tipo_activo,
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

        if (cambios.length > 0) {
            await registrarEvento(tx, {
                idActivo,
                idTipoEvento: EVENTOS.ACTUALIZACION,
                idUsuario,
                descripcion: `Actualización de datos del activo ${generales.numero_inventario}.`,
                estadoAnterior: anterior.estado_actual,
                estadoNuevo,
                valorAnterior: valoresAnteriores.join(" | ").slice(0, 500),
                valorNuevo: valoresNuevos.join(" | ").slice(0, 500),
                observaciones: `Se actualizaron los siguientes datos: ${cambios.join(", ")}.`
            });
        }

        await tx.commit();

        return res.json({
            mensaje: "Activo y características técnicas actualizados correctamente.",
            movimientos_registrados: cambios.length > 0 ? 1 : 0
        });

    } catch (error) {
        if (tx) {
            try {
                await tx.rollback();
            } catch (rollbackError) {
                console.error("Error al revertir actualización:", rollbackError.message);
            }
        }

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
                mensaje: "El identificador del activo no es válido."
            });
        }

        if (![
            "Disponible",
            "En mantenimiento",
            "En reparación",
            "En bodega",
            "En resguardo",
            "Baja"
        ].includes(estado_activo)) {
            return res.status(400).json({
                mensaje: "El estado proporcionado no es válido."
            });
        }

        if (estado_activo === "Baja") {
            if (!String(motivo_baja || "").trim()) {
                return res.status(400).json({
                    mensaje: "Debes proporcionar el motivo de la baja."
                });
            }

            if (fecha_baja && !validarFechaISO(fecha_baja)) {
                return res.status(400).json({
                    mensaje: "La fecha de baja debe ser una fecha válida con formato AAAA-MM-DD."
                });
            }
        }

        const idUsuario = Number(req.usuario?.id_usuario);

        if (!identificadorValido(idUsuario)) {
            return res.status(401).json({
                mensaje: "No se pudo identificar al usuario que realiza la operación."
            });
        }

        const pool = await sql.connect();

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        if (!(await validarUsuarioActivo(transaction, idUsuario))) {
            await transaction.rollback();

            return res.status(401).json({
                mensaje: "El usuario que realiza la operación no existe o está inactivo."
            });
        }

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

        const datosActivo = activo.recordset[0];
        const estadoAnterior = datosActivo.estado_actual;

        if (estadoAnterior === estado_activo) {
            await transaction.rollback();

            return res.status(409).json({
                mensaje: "El activo ya se encuentra en ese estado. No se registró ningún movimiento."
            });
        }

        // NO PERMITIR CAMBIOS DE ESTADO CON UNA ASIGNACIÓN ACTIVA
        const asignacionActiva = await new sql.Request(transaction)
            .input("id_activo", sql.BigInt, idActivo)
            .query(`
                SELECT TOP (1) id_asignacion
                FROM dbo.SIS_ASIGNACION_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                WHERE id_activo = @id_activo
                  AND estado_asignacion = N'Activa';
            `);

        if (asignacionActiva.recordset.length > 0) {
            await transaction.rollback();

            return res.status(409).json({
                mensaje: "El activo tiene una asignación activa. Primero debes finalizarla mediante Recepción física por TI."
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
                mensaje: "No se encontró el estado solicitado."
            });
        }

        const fechaBajaFinal = estado_activo === "Baja"
            ? (fecha_baja || new Date().toISOString().slice(0, 10))
            : null;

        await new sql.Request(transaction)
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_estado_activo", sql.BigInt, estado.recordset[0].id_estado_activo)
            .input("fecha_baja", sql.Date, fechaBajaFinal)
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
            valorAnterior: estadoAnterior,
            valorNuevo: estado_activo,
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
                console.error(
                    "Error al revertir la transacción:",
                    errorRollback.message
                );
            }
        }

        console.error(
            "Error al actualizar estado del activo:",
            error.message
        );

        return res.status(500).json({
            mensaje: "Error al actualizar el estado del activo."
        });
    }
});

module.exports = router;