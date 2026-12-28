
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

const ESTADO_ASIGNADO = "Asignado";
const ESTADO_DISPONIBLE = "Disponible";
const ESTADO_MANTENIMIENTO = "En mantenimiento";

const texto = (valor) => String(valor ?? "").trim();

const obtenerIdTipoEvento = async (request, patrones, nombrePreferido = null) => {
    const resultado = await request
        .input("nombrePreferidoEvento", sql.NVarChar(100), nombrePreferido)
        .query(`
            SELECT TOP (1) id_tipo_evento, nombre
            FROM dbo.CAT_TIPO_EVENTO
            WHERE habilitado = 1
              AND (
                    (@nombrePreferidoEvento IS NOT NULL AND nombre = @nombrePreferidoEvento)
                    ${patrones.map((_, i) => `OR nombre LIKE @patronEvento${i}`).join("\n                    ")}
              )
            ORDER BY
                CASE
                    WHEN @nombrePreferidoEvento IS NOT NULL AND nombre = @nombrePreferidoEvento THEN 0
                    ELSE 1
                END,
                nombre;
        `);

    return resultado.recordset[0] || null;
};

const agregarPatronesEvento = (request, patrones) => {
    patrones.forEach((patron, indice) => {
        request.input(`patronEvento${indice}`, sql.NVarChar(100), patron);
    });
    return request;
};

const obtenerEstadoActivo = async (request, nombre) => {
    const resultado = await request
        .input("nombreEstadoActivo", sql.NVarChar(50), nombre)
        .query(`
            SELECT TOP (1) id_estado_activo
            FROM dbo.CAT_ESTADO_ACTIVO
            WHERE nombre = @nombreEstadoActivo
              AND habilitado = 1;
        `);

    return resultado.recordset[0]?.id_estado_activo ?? null;
};

const validarUsuarioActivo = async (transaction, idUsuario) => {
    const resultado = await new sql.Request(transaction)
        .input("idUsuarioValidar", sql.BigInt, idUsuario)
        .query(`
            SELECT id_usuario
            FROM dbo.SIS_USUARIO
            WHERE id_usuario = @idUsuarioValidar
              AND estado_usuario = N'Activo';
        `);

    return resultado.recordset.length > 0;
};

// Consultar el historial completo de asignaciones.
router.get("/", async (_req, res) => {
    try {
        const pool = await sql.connect();
        const resultado = await pool.request().query(`
            SELECT
                a.id_asignacion,
                a.id_activo,
                ac.numero_inventario,
                ac.marca,
                ac.modelo,
                a.id_colaborador,
                c.nombre AS nombre_colaborador,
                c.apellidos AS apellidos_colaborador,
                a.id_departamento,
                d.nombre AS departamento,
                a.id_usuario_entrega,
                ue.nombre_usuario AS usuario_entrega,
                a.id_usuario_recepcion,
                ur.nombre_usuario AS usuario_recepcion,
                a.fecha_asignacion,
                a.fecha_devolucion_prevista,
                a.fecha_devolucion_real,
                a.tipo_asignacion,
                a.estado_asignacion,
                a.condicion_entrega,
                a.condicion_devolucion
            FROM dbo.SIS_ASIGNACION_ACTIVO AS a
            INNER JOIN dbo.SIS_ACTIVO AS ac
                ON ac.id_activo = a.id_activo
            INNER JOIN dbo.SIS_COLABORADOR AS c
                ON c.id_colaborador = a.id_colaborador
            INNER JOIN dbo.CAT_DEPARTAMENTO AS d
                ON d.id_departamento = a.id_departamento
            INNER JOIN dbo.SIS_USUARIO AS ue
                ON ue.id_usuario = a.id_usuario_entrega
            LEFT JOIN dbo.SIS_USUARIO AS ur
                ON ur.id_usuario = a.id_usuario_recepcion
            ORDER BY a.fecha_asignacion DESC, a.id_asignacion DESC;
        `);

        return res.json({
            mensaje: "Asignaciones consultadas correctamente",
            asignaciones: resultado.recordset
        });
    } catch (error) {
        console.error("Error al consultar asignaciones:", error.message);
        return res.status(500).json({
            mensaje: "No fue posible consultar las asignaciones."
        });
    }
});

// Consultar los movimientos del Kardex.
router.get("/kardex", async (_req, res) => {
    try {
        const pool = await sql.connect();
        const resultado = await pool.request().query(`
            SELECT
                e.id_evento,
                e.id_activo,
                a.numero_inventario,
                e.id_tipo_evento,
                t.nombre AS tipo_evento,
                e.id_usuario,
                u.nombre_usuario,
                CONVERT(VARCHAR(23), e.fecha_evento, 121) AS fecha_evento,
                e.descripcion,
                e.estado_anterior,
                e.estado_nuevo,
                e.valor_anterior,
                e.valor_nuevo,
                e.observaciones
            FROM dbo.SIS_EVENTO_ACTIVO AS e
            INNER JOIN dbo.SIS_ACTIVO AS a
                ON a.id_activo = e.id_activo
            INNER JOIN dbo.CAT_TIPO_EVENTO AS t
                ON t.id_tipo_evento = e.id_tipo_evento
            INNER JOIN dbo.SIS_USUARIO AS u
                ON u.id_usuario = e.id_usuario
            ORDER BY e.fecha_evento DESC, e.id_evento DESC;
        `);

        return res.json({ movimientos: resultado.recordset });
    } catch (error) {
        console.error("Error al consultar el Kardex:", error.message);
        return res.status(500).json({
            mensaje: "No fue posible consultar el Kardex."
        });
    }
});

// Registrar una asignación posterior al alta del activo.
// El alta inicial con estado Asignado se registra desde activos.routes.js.
router.post("/", async (req, res) => {
    const {
        id_activo,
        id_colaborador,
        id_departamento,
        fecha_asignacion,
        condicion_entrega,
        observaciones
    } = req.body || {};

    const idActivo = Number(id_activo);
    const idColaborador = Number(id_colaborador);
    const idDepartamento = Number(id_departamento);
    const idUsuario = Number(req.usuario?.id_usuario);
    const fecha = new Date(fecha_asignacion);

    const hoy = new Date();
    const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

    if (
        !Number.isSafeInteger(idActivo) || idActivo <= 0 ||
        !Number.isSafeInteger(idColaborador) || idColaborador <= 0 ||
        !Number.isSafeInteger(idDepartamento) || idDepartamento <= 0 ||
        !fecha_asignacion ||
        Number.isNaN(fecha.getTime()) ||
        String(fecha_asignacion).slice(0, 10) > fechaHoy ||
        !Number.isSafeInteger(idUsuario) || idUsuario <= 0
    ) {
        return res.status(400).json({
            mensaje: "Completa los datos obligatorios de la asignación."
        });
    }

    let transaction;

    try {
        const pool = await sql.connect();
        transaction = new sql.Transaction(pool);
        await transaction.begin();

        if (!(await validarUsuarioActivo(transaction, idUsuario))) {
            throw new Error("El usuario que registra la asignación no existe o está inactivo.");
        }

        const activo = await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, idActivo)
            .query(`
                SELECT
                    a.id_activo,
                    a.numero_inventario,
                    a.id_estado_activo,
                    ea.nombre AS estado_activo,
                    ea.permite_asignacion
                FROM dbo.SIS_ACTIVO AS a WITH (UPDLOCK, HOLDLOCK)
                INNER JOIN dbo.CAT_ESTADO_ACTIVO AS ea
                    ON ea.id_estado_activo = a.id_estado_activo
                WHERE a.id_activo = @idActivo;
            `);

        if (!activo.recordset.length) {
            throw new Error("El activo seleccionado no existe.");
        }

        const activoActual = activo.recordset[0];

        if (activoActual.estado_activo !== ESTADO_DISPONIBLE) {
            throw new Error(
                `El activo debe estar en estado Disponible para asignarse. Estado actual: ${activoActual.estado_activo}.`
            );
        }

        if (!activoActual.permite_asignacion) {
            throw new Error("El estado actual del activo no permite asignaciones.");
        }

        const asignacionActiva = await new sql.Request(transaction)
            .input("idActivoAsignacion", sql.BigInt, idActivo)
            .query(`
                SELECT TOP (1) id_asignacion
                FROM dbo.SIS_ASIGNACION_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                WHERE id_activo = @idActivoAsignacion
                  AND estado_asignacion = N'Activa';
            `);

        if (asignacionActiva.recordset.length) {
            throw new Error("El activo ya cuenta con una asignación activa.");
        }

        const colaborador = await new sql.Request(transaction)
            .input("idColaborador", sql.BigInt, idColaborador)
            .input("idDepartamento", sql.BigInt, idDepartamento)
            .query(`
                SELECT
                    c.id_colaborador,
                    CONCAT(c.nombre, N' ', c.apellidos) AS nombre_completo,
                    d.nombre AS departamento
                FROM dbo.SIS_COLABORADOR AS c
                INNER JOIN dbo.CAT_DEPARTAMENTO AS d
                    ON d.id_departamento = c.id_departamento
                WHERE c.id_colaborador = @idColaborador
                  AND c.id_departamento = @idDepartamento
                  AND c.estado_colaborador = N'Activo';
            `);

        if (!colaborador.recordset.length) {
            throw new Error("El colaborador no está activo o no pertenece al departamento seleccionado.");
        }

        const estadoAsignado = await obtenerEstadoActivo(
            new sql.Request(transaction),
            ESTADO_ASIGNADO
        );

        if (!estadoAsignado) {
            throw new Error("No existe el estado habilitado Asignado en CAT_ESTADO_ACTIVO.");
        }

        const solicitudEvento = agregarPatronesEvento(
            new sql.Request(transaction),
            ["%asign%"]
        );
        const tipoEvento = await obtenerIdTipoEvento(
            solicitudEvento,
            ["%asign%"],
            "Asignación"
        );

        if (!tipoEvento) {
            throw new Error("No existe un tipo de evento habilitado para asignaciones en CAT_TIPO_EVENTO.");
        }

        const registro = await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, idActivo)
            .input("idColaborador", sql.BigInt, idColaborador)
            .input("idDepartamento", sql.BigInt, idDepartamento)
            .input("idUsuarioEntrega", sql.BigInt, idUsuario)
            .input("fechaAsignacion", sql.DateTime2, fecha)
            .input("condicionEntrega", sql.NVarChar(500), texto(condicion_entrega) || null)
            .query(`
                INSERT INTO dbo.SIS_ASIGNACION_ACTIVO (
                    id_activo,
                    id_colaborador,
                    id_departamento,
                    id_usuario_entrega,
                    fecha_asignacion,
                    tipo_asignacion,
                    estado_asignacion,
                    condicion_entrega
                )
                OUTPUT INSERTED.id_asignacion
                VALUES (
                    @idActivo,
                    @idColaborador,
                    @idDepartamento,
                    @idUsuarioEntrega,
                    @fechaAsignacion,
                    N'Asignación',
                    N'Activa',
                    @condicionEntrega
                );
            `);

        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, idActivo)
            .input("estadoAsignado", sql.BigInt, estadoAsignado)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET id_estado_activo = @estadoAsignado
                WHERE id_activo = @idActivo;
            `);

        const detalleObservaciones = [
            texto(observaciones) ? `Observaciones: ${texto(observaciones)}` : "",
            texto(condicion_entrega) ? `Condición de entrega: ${texto(condicion_entrega)}` : ""
        ].filter(Boolean).join(" | ").substring(0, 1000);

        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, idActivo)
            .input("idTipoEvento", sql.BigInt, tipoEvento.id_tipo_evento)
            .input("idUsuario", sql.BigInt, idUsuario)
            .input("fechaEvento", sql.DateTime2, fecha)
            .input("descripcion", sql.NVarChar(1000), `Asignación del activo ${activoActual.numero_inventario}`)
            .input("estadoAnterior", sql.NVarChar(50), activoActual.estado_activo)
            .input("estadoNuevo", sql.NVarChar(50), ESTADO_ASIGNADO)
            .input("valorAnterior", sql.NVarChar(500), "Sin responsable")
            .input("valorNuevo", sql.NVarChar(500), `${colaborador.recordset[0].nombre_completo} — ${colaborador.recordset[0].departamento}`)
            .input("observacionesEvento", sql.NVarChar(1000), detalleObservaciones || "Asignación de activo.")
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
                    @fechaEvento,
                    @descripcion,
                    @estadoAnterior,
                    @estadoNuevo,
                    @valorAnterior,
                    @valorNuevo,
                    @observacionesEvento
                );
            `);

        await transaction.commit();

        return res.status(201).json({
            mensaje: "Asignación registrada correctamente.",
            id_asignacion: registro.recordset[0].id_asignacion
        });
    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error("Error al cancelar la asignación:", errorRollback.message);
            }
        }

        console.error("Error al registrar asignación:", error.message);
        return res.status(400).json({
            mensaje: error.message || "No fue posible registrar la asignación."
        });
    }
});

// Finalizar una asignación por recepción de TI o reasignación directa.
router.patch("/:id/finalizar", async (req, res) => {
    const idAsignacion = Number(req.params.id);
    const {
        tipoFinalizacion,
        fechaFinalizacion,
        motivoFinalizacion,
        observacionesFinalizacion,
        id_colaborador_nuevo,
        condicionRecepcion
    } = req.body || {};

    const fecha = new Date(fechaFinalizacion);
    const idUsuario = Number(req.usuario?.id_usuario);
    const esReasignacion = tipoFinalizacion === "Reasignación directa";
    const esRecepcion = tipoFinalizacion === "Recepción física por TI";

    if (
        !Number.isSafeInteger(idAsignacion) || idAsignacion <= 0 ||
        !fechaFinalizacion || Number.isNaN(fecha.getTime()) ||
        !texto(motivoFinalizacion) ||
        !Number.isSafeInteger(idUsuario) || idUsuario <= 0 ||
        (!esReasignacion && !esRecepcion)
    ) {
        return res.status(400).json({
            mensaje: "Los datos para finalizar la asignación están incompletos o no son válidos."
        });
    }

    const hoy = new Date();
    const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

    if (String(fechaFinalizacion).slice(0, 10) > fechaHoy) {
        return res.status(400).json({
            mensaje: "La fecha de finalización no puede ser futura."
        });
    }

    const idColaboradorNuevo = Number(id_colaborador_nuevo);

    if (esReasignacion && (!Number.isSafeInteger(idColaboradorNuevo) || idColaboradorNuevo <= 0)) {
        return res.status(400).json({
            mensaje: "Selecciona el nuevo colaborador para realizar la reasignación."
        });
    }

    if (esRecepcion && !texto(condicionRecepcion)) {
        return res.status(400).json({
            mensaje: "Selecciona la condición en la que se recibe el activo."
        });
    }

    let transaction;

    try {
        const pool = await sql.connect();
        transaction = new sql.Transaction(pool);
        await transaction.begin();

        if (!(await validarUsuarioActivo(transaction, idUsuario))) {
            throw new Error("El usuario que realiza la operación no existe o está inactivo.");
        }

        const consultaAsignacion = await new sql.Request(transaction)
            .input("idAsignacion", sql.BigInt, idAsignacion)
            .query(`
                SELECT
                    a.*,
                    ac.numero_inventario,
                    ac.id_estado_activo,
                    ea.nombre AS estado_activo,
                    c.nombre AS nombre_colaborador,
                    c.apellidos AS apellidos_colaborador,
                    d.nombre AS departamento_colaborador
                FROM dbo.SIS_ASIGNACION_ACTIVO AS a WITH (UPDLOCK, HOLDLOCK)
                INNER JOIN dbo.SIS_ACTIVO AS ac WITH (UPDLOCK, HOLDLOCK)
                    ON ac.id_activo = a.id_activo
                INNER JOIN dbo.CAT_ESTADO_ACTIVO AS ea
                    ON ea.id_estado_activo = ac.id_estado_activo
                INNER JOIN dbo.SIS_COLABORADOR AS c
                    ON c.id_colaborador = a.id_colaborador
                INNER JOIN dbo.CAT_DEPARTAMENTO AS d
                    ON d.id_departamento = c.id_departamento
                WHERE a.id_asignacion = @idAsignacion
                  AND a.estado_asignacion = N'Activa';
            `);

        if (!consultaAsignacion.recordset.length) {
            throw new Error("La asignación no existe o ya fue finalizada.");
        }

        const actual = consultaAsignacion.recordset[0];

        if (actual.estado_activo !== ESTADO_ASIGNADO) {
            throw new Error(
                `El activo debe estar en estado ${ESTADO_ASIGNADO} para finalizar o reasignar la asignación. Estado actual: ${actual.estado_activo}.`
            );
        }

        const fechaAsignacion = new Date(actual.fecha_asignacion);
        const fechaOperacion = new Date(`${String(fechaFinalizacion).slice(0, 10)}T00:00:00`);
        fechaAsignacion.setHours(0, 0, 0, 0);
        fechaOperacion.setHours(0, 0, 0, 0);

        if (fechaOperacion < fechaAsignacion) {
            throw new Error("La fecha de finalización no puede ser anterior a la fecha de asignación.");
        }

        let nuevoColaborador = null;

        if (esReasignacion) {
            const consultaNuevo = await new sql.Request(transaction)
                .input("idColaboradorNuevo", sql.BigInt, idColaboradorNuevo)
                .query(`
                    SELECT
                        id_colaborador,
                        id_departamento,
                        nombre,
                        apellidos
                    FROM dbo.SIS_COLABORADOR
                    WHERE id_colaborador = @idColaboradorNuevo
                      AND estado_colaborador = N'Activo';
                `);

            if (!consultaNuevo.recordset.length) {
                throw new Error("El nuevo colaborador no existe o está inactivo.");
            }

            nuevoColaborador = consultaNuevo.recordset[0];

            if (Number(nuevoColaborador.id_colaborador) === Number(actual.id_colaborador)) {
                throw new Error("Selecciona un colaborador distinto al responsable actual del activo.");
            }

            if (!nuevoColaborador.id_departamento) {
                throw new Error("El nuevo colaborador no tiene un departamento registrado.");
            }
        }

        const condicionDevolucion = esRecepcion ? texto(condicionRecepcion) : null;

        await new sql.Request(transaction)
            .input("idAsignacion", sql.BigInt, idAsignacion)
            .input("fechaFinalizacion", sql.DateTime2, fecha)
            .input("idUsuarioRecepcion", sql.BigInt, esRecepcion ? idUsuario : null)
            .input("condicionDevolucion", sql.NVarChar(500), condicionDevolucion)
            .query(`
                UPDATE dbo.SIS_ASIGNACION_ACTIVO
                SET
                    estado_asignacion = N'Finalizada',
                    fecha_devolucion_real = @fechaFinalizacion,
                    id_usuario_recepcion = @idUsuarioRecepcion,
                    condicion_devolucion = @condicionDevolucion
                WHERE id_asignacion = @idAsignacion;
            `);

        const observacionesKardex = [
            `Motivo: ${texto(motivoFinalizacion)}`,
            texto(observacionesFinalizacion) ? `Observaciones: ${texto(observacionesFinalizacion)}` : "",
            esRecepcion ? `Condición de recepción: ${condicionDevolucion}` : ""
        ].filter(Boolean).join(" | ").substring(0, 1000);

        if (esReasignacion) {
            const solicitudEvento = agregarPatronesEvento(
                new sql.Request(transaction),
                ["%reasign%"]
            );
            const tipoEvento = await obtenerIdTipoEvento(
                solicitudEvento,
                ["%reasign%"],
                "Reasignación"
            );

            if (!tipoEvento) {
                throw new Error("No existe un tipo de evento habilitado para reasignaciones en CAT_TIPO_EVENTO.");
            }

            const nuevoRegistro = await new sql.Request(transaction)
                .input("idActivo", sql.BigInt, actual.id_activo)
                .input("idColaborador", sql.BigInt, nuevoColaborador.id_colaborador)
                .input("idDepartamento", sql.BigInt, nuevoColaborador.id_departamento)
                .input("idUsuarioEntrega", sql.BigInt, idUsuario)
                .input("fechaAsignacion", sql.DateTime2, fecha)
                .query(`
                    INSERT INTO dbo.SIS_ASIGNACION_ACTIVO (
                        id_activo,
                        id_colaborador,
                        id_departamento,
                        id_usuario_entrega,
                        fecha_asignacion,
                        tipo_asignacion,
                        estado_asignacion,
                        condicion_entrega
                    )
                    OUTPUT INSERTED.id_asignacion
                    VALUES (
                        @idActivo,
                        @idColaborador,
                        @idDepartamento,
                        @idUsuarioEntrega,
                        @fechaAsignacion,
                        N'Reasignación',
                        N'Activa',
                        NULL
                    );
                `);

            await new sql.Request(transaction)
                .input("idActivo", sql.BigInt, actual.id_activo)
                .input("idTipoEvento", sql.BigInt, tipoEvento.id_tipo_evento)
                .input("idUsuario", sql.BigInt, idUsuario)
                .input("fechaEvento", sql.DateTime2, fecha)
                .input("descripcion", sql.NVarChar(1000), `Reasignación del activo ${actual.numero_inventario}`)
                .input("estadoAnterior", sql.NVarChar(50), ESTADO_ASIGNADO)
                .input("estadoNuevo", sql.NVarChar(50), ESTADO_ASIGNADO)
                .input("valorAnterior", sql.NVarChar(500), `${actual.nombre_colaborador} ${actual.apellidos_colaborador} — ${actual.departamento_colaborador}`.trim())
                .input("valorNuevo", sql.NVarChar(500), `${nuevoColaborador.nombre} ${nuevoColaborador.apellidos}`.trim())
                .input("observacionesEvento", sql.NVarChar(1000), observacionesKardex)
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
                        @fechaEvento,
                        @descripcion,
                        @estadoAnterior,
                        @estadoNuevo,
                        @valorAnterior,
                        @valorNuevo,
                        @observacionesEvento
                    );
                `);

            await transaction.commit();

            return res.json({
                mensaje: "Activo reasignado correctamente.",
                id_asignacion: nuevoRegistro.recordset[0].id_asignacion
            });
        }

        const nombreEstadoNuevo = condicionDevolucion.toLowerCase() === "dañado"
            ? ESTADO_MANTENIMIENTO
            : ESTADO_DISPONIBLE;

        const idEstadoNuevo = await obtenerEstadoActivo(
            new sql.Request(transaction),
            nombreEstadoNuevo
        );

        if (!idEstadoNuevo) {
            throw new Error(`No existe el estado habilitado ${nombreEstadoNuevo} en CAT_ESTADO_ACTIVO.`);
        }

        const solicitudEventoRecepcion = agregarPatronesEvento(
            new sql.Request(transaction),
            ["%devol%", "%recep%"]
        );
        const tipoEventoRecepcion = await obtenerIdTipoEvento(
            solicitudEventoRecepcion,
            ["%devol%", "%recep%"]
        );

        if (!tipoEventoRecepcion) {
            throw new Error("No existe un tipo de evento habilitado para recepción o devolución en CAT_TIPO_EVENTO.");
        }

        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, actual.id_activo)
            .input("idEstadoNuevo", sql.BigInt, idEstadoNuevo)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET id_estado_activo = @idEstadoNuevo
                WHERE id_activo = @idActivo;
            `);

        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, actual.id_activo)
            .input("idTipoEvento", sql.BigInt, tipoEventoRecepcion.id_tipo_evento)
            .input("idUsuario", sql.BigInt, idUsuario)
            .input("fechaEvento", sql.DateTime2, fecha)
            .input("descripcion", sql.NVarChar(1000), `Recepción del activo ${actual.numero_inventario} por TI`)
            .input("estadoAnterior", sql.NVarChar(50), ESTADO_ASIGNADO)
            .input("estadoNuevo", sql.NVarChar(50), nombreEstadoNuevo)
            .input(
                "valorAnterior",
                sql.NVarChar(500),
                `${actual.nombre_colaborador} ${actual.apellidos_colaborador} — ${actual.departamento_colaborador} — ${ESTADO_ASIGNADO}`.trim()
            )
            .input(
                "valorNuevo",
                sql.NVarChar(500),
                `Sin responsable — ${nombreEstadoNuevo}`
            )
            .input("observacionesEvento", sql.NVarChar(1000), observacionesKardex)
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
                    @fechaEvento,
                    @descripcion,
                    @estadoAnterior,
                    @estadoNuevo,
                    @valorAnterior,
                    @valorNuevo,
                    @observacionesEvento
                );
            `);

        await transaction.commit();

        return res.json({
            mensaje: "Recepción física registrada correctamente.",
            nuevo_estado: nombreEstadoNuevo
        });
    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error("Error al cancelar la finalización:", errorRollback.message);
            }
        }

        console.error("Error al finalizar asignación:", error.message);
        return res.status(400).json({
            mensaje: error.message || "No fue posible finalizar la asignación."
        });
    }
});

module.exports = router;
