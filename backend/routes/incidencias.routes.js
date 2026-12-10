
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");
// Consultar técnicos activos de soporte
router.get("/tecnicos", async (req, res) => {
  try {
    const pool = await sql.connect();

    const resultado = await pool.request().query(`
      SELECT DISTINCT
        u.id_usuario,
        u.id_colaborador,
        u.nombre_usuario AS usuario,
        c.nombre,
        c.apellidos
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      INNER JOIN dbo.SIS_USUARIO_ROL ur
        ON ur.id_usuario = u.id_usuario
      INNER JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      WHERE u.estado_usuario = N'Activo'
        AND c.estado_colaborador = N'Activo'
        AND ur.estado_asignacion = N'Activo'
        AND (
          ur.fecha_finalizacion IS NULL
          OR ur.fecha_finalizacion > SYSDATETIME()
        )
        AND r.habilitado = 1
        AND r.es_rol_tecnico = 1
      ORDER BY c.apellidos, c.nombre;
    `);

    res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar técnicos de incidencias:", error);
    res.status(500).json({
      mensaje: "No fue posible consultar los técnicos de soporte."
    });
  }
});
// Consultar técnicos activos de soporte

 // Consultar incidencias


 // Consultar incidencias
router.get("/", async (req, res) => {
    try {
        const resultado = await sql.query(`
            SELECT
                i.id_incidencia,
                i.id_activo,
                i.id_colaborador_reporta,
                i.id_usuario_registro,
                i.id_usuario_tecnico,
                u.nombre_usuario AS usuario_tecnico,
                c.nombre AS nombre_tecnico,
                c.apellidos AS apellidos_tecnico,
                i.titulo,
                i.descripcion,
                i.prioridad,
                i.estado_incidencia,
                i.fecha_reporte,
                i.fecha_cierre,
                i.solucion,
                i.observaciones
            FROM dbo.SIS_INCIDENCIA i
            LEFT JOIN dbo.SIS_USUARIO u
                ON u.id_usuario = i.id_usuario_tecnico
            LEFT JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
            ORDER BY i.fecha_reporte DESC;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar incidencias:", error);
        res.status(500).json({
            mensaje: "No se pudieron consultar las incidencias."
        });
    }
});

// Consultar incidencias
router.get("/", async (req, res) => {
    try {
        const resultado = await sql.query(`
            SELECT
                id_incidencia,
                id_activo,
                id_colaborador_reporta,
                id_usuario_registro,
                titulo,
                descripcion,
                prioridad,
                estado_incidencia,
                fecha_reporte,
                fecha_cierre,
                solucion,
                observaciones
            FROM dbo.SIS_INCIDENCIA
            ORDER BY fecha_reporte DESC;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar incidencias:", error);
        res.status(500).json({
            mensaje: "No se pudieron consultar las incidencias."
        });
    }
});


// Registrar incidencia
router.post("/", async (req, res) => {
    let transaccion = null;

    try {
        const {
            id_activo,
            id_colaborador_reporta,
            id_usuario_tecnico,
            titulo,
            descripcion,
            prioridad,
            observaciones
        } = req.body;

        if (
            !id_activo ||
            !titulo?.trim() ||
            !descripcion?.trim() ||
            !prioridad
        ) {
            return res.status(400).json({
                mensaje: "Completa los datos obligatorios de la incidencia."
            });
        }

        // Validar que el técnico seleccionado esté autorizado.
        if (id_usuario_tecnico) {
            const tecnicoValido = await sql.query`
                SELECT DISTINCT u.id_usuario
                FROM dbo.SIS_USUARIO u
                INNER JOIN dbo.SIS_COLABORADOR c
                    ON c.id_colaborador = u.id_colaborador
                INNER JOIN dbo.SIS_USUARIO_ROL ur
                    ON ur.id_usuario = u.id_usuario
                INNER JOIN dbo.SIS_ROL r
                    ON r.id_rol = ur.id_rol
                WHERE u.id_usuario = ${Number(id_usuario_tecnico)}
                    AND u.estado_usuario = N'Activo'
                    AND c.estado_colaborador = N'Activo'
                    AND ur.estado_asignacion = N'Activo'
                    AND (
                        ur.fecha_finalizacion IS NULL
                        OR ur.fecha_finalizacion > SYSDATETIME()
                    )
                    AND r.habilitado = 1
                    AND r.es_rol_tecnico = 1;
            `;

            if (tecnicoValido.recordset.length === 0) {
                return res.status(400).json({
                    mensaje: "El usuario seleccionado no es un técnico activo autorizado."
                });
            }
        }

        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();

        // Obtener el número de inventario del equipo.
        const activoResult = await new sql.Request(transaccion)
            .input("id_activo", sql.BigInt, Number(id_activo))
            .query(`
                SELECT numero_inventario
                FROM dbo.SIS_ACTIVO
                WHERE id_activo = @id_activo;
            `);

        if (activoResult.recordset.length === 0) {
            throw new Error("El equipo seleccionado no existe.");
        }

        const numeroInventario =
            activoResult.recordset[0].numero_inventario;

        // Registrar la incidencia.
        const resultado = await new sql.Request(transaccion)
            .input("id_activo", sql.BigInt, Number(id_activo))
            .input(
                "id_colaborador_reporta",
                sql.BigInt,
                id_colaborador_reporta
                    ? Number(id_colaborador_reporta)
                    : null
            )
            .input(
                "id_usuario_registro",
                sql.BigInt,
                Number(req.usuario.id_usuario)
            )
            .input(
                "id_usuario_tecnico",
                sql.BigInt,
                id_usuario_tecnico
                    ? Number(id_usuario_tecnico)
                    : null
            )
            .input("titulo", sql.NVarChar, titulo.trim())
            .input("descripcion", sql.NVarChar, descripcion.trim())
            .input("prioridad", sql.NVarChar, prioridad)
            .input("observaciones", sql.NVarChar, observaciones?.trim() || null)
            .query(`
                INSERT INTO dbo.SIS_INCIDENCIA (
                    id_activo,
                    id_colaborador_reporta,
                    id_usuario_registro,
                    id_usuario_tecnico,
                    titulo,
                    descripcion,
                    prioridad,
                    estado_incidencia,
                    fecha_reporte,
                    fecha_cierre,
                    solucion,
                    observaciones
                )
                OUTPUT INSERTED.id_incidencia
                VALUES (
                    @id_activo,
                    @id_colaborador_reporta,
                    @id_usuario_registro,
                    @id_usuario_tecnico,
                    @titulo,
                    @descripcion,
                    @prioridad,
                    N'Abierta',
                    SYSDATETIME(),
                    NULL,
                    NULL,
                    @observaciones
                );
            `);

        const idIncidencia = resultado.recordset[0].id_incidencia;

        // Registrar el evento en Kardex.
        await new sql.Request(transaccion)
            .input("id_activo", sql.BigInt, Number(id_activo))
            .input("id_tipo_evento", sql.BigInt, 14)
            .input(
                "id_usuario",
                sql.BigInt,
                Number(req.usuario.id_usuario)
            )
            .input(
                "descripcion",
                sql.NVarChar(1000),
                `Incidencia registrada: ${titulo.trim()}. Equipo: ${numeroInventario}.`
            )
            .input("estado_nuevo", sql.NVarChar(50), "Abierta")
            .input("valor_nuevo", sql.NVarChar(500), titulo.trim())
            .query(`
                INSERT INTO dbo.SIS_EVENTO_ACTIVO (
                    id_activo,
                    id_tipo_evento,
                    id_usuario,
                    fecha_evento,
                    descripcion,
                    estado_nuevo,
                    valor_nuevo
                )
                VALUES (
                    @id_activo,
                    @id_tipo_evento,
                    @id_usuario,
                    SYSDATETIME(),
                    @descripcion,
                    @estado_nuevo,
                    @valor_nuevo
                );
            `);

        await transaccion.commit();
        transaccion = null;

        // Recuperar la incidencia con los datos del técnico.
        const incidenciaCreada = await sql.query`
            SELECT
                i.*,
                u.nombre_usuario AS usuario_tecnico,
                c.nombre AS nombre_tecnico,
                c.apellidos AS apellidos_tecnico
            FROM dbo.SIS_INCIDENCIA i
            LEFT JOIN dbo.SIS_USUARIO u
                ON u.id_usuario = i.id_usuario_tecnico
            LEFT JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
            WHERE i.id_incidencia = ${idIncidencia};
        `;

        res.status(201).json({
            mensaje: "Incidencia registrada y movimiento agregado al Kardex.",
            incidencia: incidenciaCreada.recordset[0]
        });

    } catch (error) {
        if (transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error("Error al revertir transacción:", errorRollback.message);
            }
        }

        console.error("Error al registrar incidencia:", error);

        res.status(500).json({
            mensaje: "No se pudo registrar la incidencia."
        });
    }
});



 // Actualizar incidencia y registrar movimientos en Kardex
router.put("/:id", async (req, res) => {
    let transaccion = null;

    try {
        const id = Number(req.params.id);
        const { estado_incidencia, solucion } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensaje: "El identificador de la incidencia no es válido."
            });
        }

        if (
            !["Abierta", "En proceso", "Cerrada", "Cancelada"].includes(
                estado_incidencia
            )
        ) {
            return res.status(400).json({
                mensaje: "El estado de la incidencia no es válido."
            });
        }

        if (
            estado_incidencia === "Cerrada" &&
            !solucion?.trim()
        ) {
            return res.status(400).json({
                mensaje: "Debes registrar la solución antes de cerrar."
            });
        }

        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();

        // Consultar la incidencia y su estado anterior.
        const anteriorResult = await new sql.Request(transaccion)
            .input("id", sql.BigInt, id)
            .query(`
                SELECT
                    i.id_activo,
                    i.estado_incidencia,
                    i.titulo,
                    a.numero_inventario
                FROM dbo.SIS_INCIDENCIA i
                INNER JOIN dbo.SIS_ACTIVO a
                    ON a.id_activo = i.id_activo
                WHERE i.id_incidencia = @id;
            `);

        if (anteriorResult.recordset.length === 0) {
            await transaccion.rollback();
            transaccion = null;

            return res.status(404).json({
                mensaje: "No se encontró la incidencia."
            });
        }

        const incidenciaAnterior = anteriorResult.recordset[0];

        const estadoAnterior = incidenciaAnterior.estado_incidencia;
        const idActivo = incidenciaAnterior.id_activo;
        const numeroInventario = incidenciaAnterior.numero_inventario;
        const titulo = incidenciaAnterior.titulo;

        // Actualizar la incidencia.
        await new sql.Request(transaccion)
            .input("id", sql.BigInt, id)
            .input(
                "estado_incidencia",
                sql.NVarChar(30),
                estado_incidencia
            )
            .input(
                "solucion",
                sql.NVarChar,
                solucion?.trim() || null
            )
            .query(`
                UPDATE dbo.SIS_INCIDENCIA
                SET
                    estado_incidencia = @estado_incidencia,
                    solucion = @solucion,
                    fecha_cierre = CASE
                        WHEN @estado_incidencia = N'Cerrada'
                            THEN SYSDATETIME()
                        ELSE NULL
                    END
                WHERE id_incidencia = @id;
            `);

        // Determinar el evento de Kardex según el nuevo estado.
        let idTipoEvento = null;

        if (estadoAnterior !== estado_incidencia) {
            if (estado_incidencia === "En proceso") {
                idTipoEvento = 15;
            } else if (estado_incidencia === "Cerrada") {
                idTipoEvento = 16;
            } else if (estado_incidencia === "Cancelada") {
                idTipoEvento = 17;
            }
        }

        // Registrar el movimiento únicamente si hubo transición.
        if (idTipoEvento !== null) {
            await new sql.Request(transaccion)
                .input("id_activo", sql.BigInt, idActivo)
                .input("id_tipo_evento", sql.BigInt, idTipoEvento)
                .input(
                    "id_usuario",
                    sql.BigInt,
                    Number(req.usuario.id_usuario)
                )
                .input(
                    "descripcion",
                    sql.NVarChar(1000),
                    `Incidencia ${estado_incidencia.toLowerCase()}: ${titulo}. Equipo: ${numeroInventario}.`
                )
                .input(
                    "estado_anterior",
                    sql.NVarChar(50),
                    estadoAnterior
                )
                .input(
                    "estado_nuevo",
                    sql.NVarChar(50),
                    estado_incidencia
                )
                .input(
                    "valor_nuevo",
                    sql.NVarChar(500),
                    titulo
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
                        valor_nuevo
                    )
                    VALUES (
                        @id_activo,
                        @id_tipo_evento,
                        @id_usuario,
                        SYSDATETIME(),
                        @descripcion,
                        @estado_anterior,
                        @estado_nuevo,
                        @valor_nuevo
                    );
                `);
        }

        await transaccion.commit();
        transaccion = null;

        // Recuperar la incidencia actualizada con el técnico responsable.
        const incidenciaActualizada = await sql.query`
            SELECT
                i.*,
                u.nombre_usuario AS usuario_tecnico,
                c.nombre AS nombre_tecnico,
                c.apellidos AS apellidos_tecnico
            FROM dbo.SIS_INCIDENCIA i
            LEFT JOIN dbo.SIS_USUARIO u
                ON u.id_usuario = i.id_usuario_tecnico
            LEFT JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
            WHERE i.id_incidencia = ${id};
        `;

        res.json({
            mensaje: "Incidencia actualizada y movimiento registrado en Kardex.",
            incidencia: incidenciaActualizada.recordset[0]
        });

    } catch (error) {
        if (transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir transacción:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al actualizar incidencia:", error);

        res.status(500).json({
            mensaje: "No se pudo actualizar la incidencia."
        });
    }
});


module.exports = router;
