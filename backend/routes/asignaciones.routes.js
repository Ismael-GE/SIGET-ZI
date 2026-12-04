
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// ============================================
// CONSULTAR ASIGNACIONES
// ============================================
router.get("/", async (req, res) => {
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
                a.id_ubicacion,
                u.nombre AS ubicacion,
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
            FROM dbo.SIS_ASIGNACION_ACTIVO a
            INNER JOIN dbo.SIS_ACTIVO ac
                ON a.id_activo = ac.id_activo
            INNER JOIN dbo.SIS_COLABORADOR c
                ON a.id_colaborador = c.id_colaborador
            INNER JOIN dbo.CAT_DEPARTAMENTO d
                ON a.id_departamento = d.id_departamento
            INNER JOIN dbo.CAT_UBICACION u
                ON a.id_ubicacion = u.id_ubicacion
            INNER JOIN dbo.SIS_USUARIO ue
                ON a.id_usuario_entrega = ue.id_usuario
            LEFT JOIN dbo.SIS_USUARIO ur
                ON a.id_usuario_recepcion = ur.id_usuario
            ORDER BY a.id_asignacion DESC;
        `);

        return res.json({
            mensaje: "Asignaciones consultadas correctamente",
            asignaciones: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar asignaciones:", error.message);

        return res.status(500).json({
            mensaje: "Error al consultar las asignaciones"
        });
    }
});

// ============================================
// CONSULTAR MOVIMIENTOS DEL KARDEX
// ============================================
router.get("/kardex", async (req, res) => {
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
                us.nombre_usuario,
                e.fecha_evento,
                e.descripcion,
                e.estado_anterior,
                e.estado_nuevo,
                e.valor_anterior,
                e.valor_nuevo,
                e.observaciones
            FROM dbo.SIS_EVENTO_ACTIVO e
            INNER JOIN dbo.SIS_ACTIVO a
                ON e.id_activo = a.id_activo
            INNER JOIN dbo.CAT_TIPO_EVENTO t
                ON e.id_tipo_evento = t.id_tipo_evento
            INNER JOIN dbo.SIS_USUARIO us
                ON e.id_usuario = us.id_usuario
            ORDER BY e.fecha_evento DESC, e.id_evento DESC;
        `);

        return res.json({
            mensaje: "Movimientos consultados correctamente",
            movimientos: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar Kardex:", error.message);

        return res.status(500).json({
            mensaje: "Error al consultar los movimientos del Kardex"
        });
    }
});

// ============================================
// REGISTRAR UNA NUEVA ASIGNACIÓN
// ============================================
router.post("/", async (req, res) => {
    const {
        id_activo,
        id_colaborador,
        id_departamento,
        id_ubicacion,
        id_usuario_entrega,
        fecha_asignacion,
        condicion_entrega,
        usuarioRecepcion,
        observaciones
    } = req.body;

    if (
        !id_activo ||
        !id_colaborador ||
        !id_departamento ||
        !id_ubicacion ||
        !id_usuario_entrega ||
        !fecha_asignacion
    ) {
        return res.status(400).json({
            mensaje: "Faltan datos obligatorios para registrar la asignación"
        });
    }

    const fecha = new Date(fecha_asignacion);

    if (Number.isNaN(fecha.getTime())) {
        return res.status(400).json({
            mensaje: "La fecha de asignación no es válida"
        });
    }

    let transaction;

    try {
        const pool = await sql.connect();

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        // Verificar que el activo exista y esté disponible.
        const activo = await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, id_activo)
            .query(`
                SELECT
                    id_activo,
                    numero_inventario,
                    id_estado_activo
                FROM dbo.SIS_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                WHERE id_activo = @idActivo;
            `);

        if (activo.recordset.length === 0) {
            throw new Error("El activo seleccionado no existe");
        }

        if (Number(activo.recordset[0].id_estado_activo) !== 7) {
            throw new Error("El activo ya no está disponible");
        }

        // Verificar que el colaborador esté activo
        // y pertenezca al departamento seleccionado.
        const colaborador = await new sql.Request(transaction)
            .input("idColaborador", sql.BigInt, id_colaborador)
            .input("idDepartamento", sql.BigInt, id_departamento)
            .query(`
                SELECT id_colaborador
                FROM dbo.SIS_COLABORADOR
                WHERE id_colaborador = @idColaborador
                  AND id_departamento = @idDepartamento
                  AND estado_colaborador = N'Activo';
            `);

        if (colaborador.recordset.length === 0) {
            throw new Error(
                "El colaborador no existe, no está activo o no pertenece al departamento seleccionado"
            );
        }

        // Verificar que el técnico exista y esté activo.
        const usuario = await new sql.Request(transaction)
            .input("idUsuario", sql.BigInt, id_usuario_entrega)
            .query(`
                SELECT id_usuario
                FROM dbo.SIS_USUARIO
                WHERE id_usuario = @idUsuario
                  AND estado_usuario = N'Activo';
            `);

        if (usuario.recordset.length === 0) {
            throw new Error("El usuario que entrega el activo no existe o no está activo");
        }

        // Registrar la asignación.
        const registro = await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, id_activo)
            .input("idColaborador", sql.BigInt, id_colaborador)
            .input("idDepartamento", sql.BigInt, id_departamento)
            .input("idUbicacion", sql.BigInt, id_ubicacion)
            .input("idUsuarioEntrega", sql.BigInt, id_usuario_entrega)
            .input("fechaAsignacion", sql.DateTime2, fecha)
            .input(
                "condicionEntrega",
                sql.NVarChar(500),
                condicion_entrega || null
            )
            .query(`
                INSERT INTO dbo.SIS_ASIGNACION_ACTIVO (
                    id_activo,
                    id_colaborador,
                    id_departamento,
                    id_ubicacion,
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
                    @idUbicacion,
                    @idUsuarioEntrega,
                    @fechaAsignacion,
                    N'Asignación',
                    N'Activa',
                    @condicionEntrega
                );
            `);

        const idAsignacion = registro.recordset[0].id_asignacion;

        // Cambiar el estado del activo a Asignado.
        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, id_activo)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET id_estado_activo = 8
                WHERE id_activo = @idActivo;
            `);

        // Preparar las observaciones del Kardex.
        const detalleObservaciones = [
            observaciones ? `Observaciones: ${observaciones}` : "",
            usuarioRecepcion ? `Recibió: ${usuarioRecepcion}` : ""
        ]
            .filter(Boolean)
            .join(" | ")
            .substring(0, 1000);

        // Registrar el movimiento en el Kardex.
        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, id_activo)
            .input("idUsuario", sql.BigInt, id_usuario_entrega)
            .input("fechaEvento", sql.DateTime2, fecha)
            .input(
                "descripcion",
                sql.NVarChar(1000),
                `Asignación del activo ${activo.recordset[0].numero_inventario}`
            )
            .input("estadoAnterior", sql.NVarChar(50), "Disponible")
            .input("estadoNuevo", sql.NVarChar(50), "Asignado")
            .input(
                "observaciones",
                sql.NVarChar(1000),
                detalleObservaciones || null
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
                    2,
                    @idUsuario,
                    @fechaEvento,
                    @descripcion,
                    @estadoAnterior,
                    @estadoNuevo,
                    @observaciones
                );
            `);

        await transaction.commit();

        return res.status(201).json({
            mensaje: "Asignación registrada correctamente",
            id_asignacion: idAsignacion
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al cancelar la operación:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al registrar asignación:", error.message);

        return res.status(400).json({
            mensaje: error.message || "No fue posible registrar la asignación"
        });
    }
});

// ============================================
// FINALIZAR O REASIGNAR UNA ASIGNACIÓN
// ============================================
router.patch("/:id/finalizar", async (req, res) => {
    const { id } = req.params;

    const {
        tipoFinalizacion,
        fechaFinalizacion,
        motivoFinalizacion,
        observacionesFinalizacion,
        id_colaborador_nuevo,
        id_usuario_entrega,
        id_usuario_recepcion,
        condicionRecepcion
    } = req.body;

    if (
        !id ||
        !tipoFinalizacion ||
        !fechaFinalizacion ||
        !motivoFinalizacion ||
        !String(motivoFinalizacion).trim()
    ) {
        return res.status(400).json({
            mensaje: "Faltan datos obligatorios para finalizar la asignación"
        });
    }

    const fecha = new Date(fechaFinalizacion);

    if (Number.isNaN(fecha.getTime())) {
        return res.status(400).json({
            mensaje: "La fecha de finalización no es válida"
        });
    }

    const esReasignacion =
        tipoFinalizacion === "Reasignación directa";

    const esRecepcion =
        tipoFinalizacion === "Recepción física por TI";

    if (!esReasignacion && !esRecepcion) {
        return res.status(400).json({
            mensaje: "El tipo de finalización no es válido"
        });
    }

    if (esReasignacion && !id_colaborador_nuevo) {
        return res.status(400).json({
            mensaje: "Selecciona el nuevo colaborador"
        });
    }

    if (!id_usuario_entrega) {
        return res.status(400).json({
            mensaje: "No se identificó al técnico que realiza la operación"
        });
    }

    if (
        esRecepcion &&
        (!id_usuario_recepcion || !condicionRecepcion)
    ) {
        return res.status(400).json({
            mensaje: "Faltan los datos de recepción del activo"
        });
    }

    let transaction;

    try {
        const pool = await sql.connect();

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        // Verificar que el técnico que realiza la operación esté activo.
        const usuarioEntrega = await new sql.Request(transaction)
            .input("idUsuario", sql.BigInt, id_usuario_entrega)
            .query(`
                SELECT id_usuario
                FROM dbo.SIS_USUARIO
                WHERE id_usuario = @idUsuario
                  AND estado_usuario = N'Activo';
            `);

        if (usuarioEntrega.recordset.length === 0) {
            throw new Error(
                "El técnico que realiza la operación no existe o no está activo"
            );
        }

        // Consultar y bloquear la asignación activa.
        const asignacion = await new sql.Request(transaction)
            .input("idAsignacion", sql.BigInt, id)
            .query(`
                SELECT
                    a.*,
                    ac.numero_inventario,
                    c.nombre,
                    c.apellidos
                FROM dbo.SIS_ASIGNACION_ACTIVO a
                INNER JOIN dbo.SIS_ACTIVO ac
                    ON a.id_activo = ac.id_activo
                INNER JOIN dbo.SIS_COLABORADOR c
                    ON a.id_colaborador = c.id_colaborador
                WHERE a.id_asignacion = @idAsignacion
                  AND a.estado_asignacion = N'Activa';
            `);

        if (asignacion.recordset.length === 0) {
            throw new Error("La asignación no existe o ya fue finalizada");
        }

        const actual = asignacion.recordset[0];

        if (fecha < new Date(actual.fecha_asignacion)) {
            throw new Error(
                "La fecha de finalización no puede ser anterior a la asignación"
            );
        }

        // En recepción física, validar al técnico que recibe el activo.
        if (esRecepcion) {
            const recepcion = await new sql.Request(transaction)
                .input(
                    "idUsuarioRecepcion",
                    sql.BigInt,
                    id_usuario_recepcion
                )
                .query(`
                    SELECT id_usuario
                    FROM dbo.SIS_USUARIO
                    WHERE id_usuario = @idUsuarioRecepcion
                      AND estado_usuario = N'Activo';
                `);

            if (recepcion.recordset.length === 0) {
                throw new Error(
                    "El usuario de recepción no existe o no está activo"
                );
            }
        }

        // En reasignación, consultar y validar al nuevo colaborador
        // antes de cerrar la asignación anterior.
        let nuevo = null;

        if (esReasignacion) {
            const nuevoColaborador = await new sql.Request(transaction)
                .input(
                    "idColaborador",
                    sql.BigInt,
                    id_colaborador_nuevo
                )
                .query(`
                    SELECT
                        id_colaborador,
                        id_departamento,
                        nombre,
                        apellidos
                    FROM dbo.SIS_COLABORADOR
                    WHERE id_colaborador = @idColaborador
                      AND estado_colaborador = N'Activo';
                `);

            if (nuevoColaborador.recordset.length === 0) {
                throw new Error(
                    "El nuevo colaborador no existe o no está activo"
                );
            }

            nuevo = nuevoColaborador.recordset[0];

            if (!nuevo.id_departamento) {
                throw new Error(
                    "No se puede reasignar el activo: el nuevo colaborador no tiene un departamento registrado."
                );
            }
        }

        // Finalizar la asignación anterior.
        const solicitudFinalizacion = new sql.Request(transaction)
            .input("idAsignacion", sql.BigInt, id)
            .input("fecha", sql.DateTime2, fecha)
            .input(
                "condicion",
                sql.NVarChar(500),
                esRecepcion ? condicionRecepcion : null
            );

        if (esRecepcion) {
            solicitudFinalizacion.input(
                "idUsuarioRecepcion",
                sql.BigInt,
                id_usuario_recepcion
            );
        }

        await solicitudFinalizacion.query(`
            UPDATE dbo.SIS_ASIGNACION_ACTIVO
            SET
                estado_asignacion = N'Finalizada',
                fecha_devolucion_real = @fecha,
                id_usuario_recepcion = ${
                    esRecepcion ? "@idUsuarioRecepcion" : "NULL"
                },
                condicion_devolucion = @condicion
            WHERE id_asignacion = @idAsignacion;
        `);

        // ========================================
        // REASIGNACIÓN DIRECTA
        // ========================================
        if (esReasignacion) {
            const registroNuevo = await new sql.Request(transaction)
                .input("idActivo", sql.BigInt, actual.id_activo)
                .input(
                    "idColaborador",
                    sql.BigInt,
                    nuevo.id_colaborador
                )
                .input(
                    "idDepartamento",
                    sql.BigInt,
                    nuevo.id_departamento
                )
                .input("idUbicacion", sql.BigInt, actual.id_ubicacion)
                .input(
                    "idUsuarioEntrega",
                    sql.BigInt,
                    id_usuario_entrega
                )
                .input("fecha", sql.DateTime2, fecha)
                .input(
                    "condicion",
                    sql.NVarChar(500),
                    actual.condicion_entrega || null
                )
                .query(`
                    INSERT INTO dbo.SIS_ASIGNACION_ACTIVO (
                        id_activo,
                        id_colaborador,
                        id_departamento,
                        id_ubicacion,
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
                        @idUbicacion,
                        @idUsuarioEntrega,
                        @fecha,
                        N'Reasignación',
                        N'Activa',
                        @condicion
                    );
                `);

            // Registrar el movimiento de reasignación en Kardex.
            const detalleReasignacion = [
                `Motivo: ${String(motivoFinalizacion).trim()}`,
                observacionesFinalizacion
                    ? `Observaciones: ${String(observacionesFinalizacion).trim()}`
                    : ""
            ]
                .filter(Boolean)
                .join(" | ")
                .substring(0, 1000);

            await new sql.Request(transaction)
                .input("idActivo", sql.BigInt, actual.id_activo)
                .input("idUsuario", sql.BigInt, id_usuario_entrega)
                .input("fecha", sql.DateTime2, fecha)
                .input(
                    "descripcion",
                    sql.NVarChar(1000),
                    `Reasignación del activo ${actual.numero_inventario}`
                )
                .input(
                    "valorAnterior",
                    sql.NVarChar(500),
                    `${actual.nombre} ${actual.apellidos}`
                )
                .input(
                    "valorNuevo",
                    sql.NVarChar(500),
                    `${nuevo.nombre} ${nuevo.apellidos}`
                )
                .input(
                    "observaciones",
                    sql.NVarChar(1000),
                    detalleReasignacion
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
                        valor_anterior,
                        valor_nuevo,
                        observaciones
                    )
                    VALUES (
                        @idActivo,
                        3,
                        @idUsuario,
                        @fecha,
                        @descripcion,
                        N'Asignado',
                        N'Asignado',
                        @valorAnterior,
                        @valorNuevo,
                        @observaciones
                    );
                `);

            await transaction.commit();

            return res.json({
                mensaje: "Activo reasignado correctamente",
                id_asignacion: registroNuevo.recordset[0].id_asignacion
            });
        }

        // ========================================
        // RECEPCIÓN FÍSICA POR TI
        // ========================================

        // Si el equipo está dañado, pasa a En mantenimiento.
        // En caso contrario, queda Disponible.
        const nuevoEstado =
            condicionRecepcion === "Dañado" ? 9 : 7;

        await new sql.Request(transaction)
            .input("idActivo", sql.BigInt, actual.id_activo)
            .input("estado", sql.BigInt, nuevoEstado)
            .query(`
                UPDATE dbo.SIS_ACTIVO
                SET id_estado_activo = @estado
                WHERE id_activo = @idActivo;
            `);

        await transaction.commit();

        return res.json({
            mensaje: "Recepción física registrada correctamente",
            nuevo_estado: nuevoEstado
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al cancelar la operación:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al finalizar asignación:", error.message);

        return res.status(400).json({
            mensaje: error.message || "No fue posible finalizar la asignación"
        });
    }
});

module.exports = router;
