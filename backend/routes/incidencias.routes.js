
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// =====================================================
// TIPOS DE EVENTO CONFIRMADOS
// =====================================================

const EVENTOS_INCIDENCIA = {
  registrada: 14,
  enProceso: 15,
  cerrada: 16,
  cancelada: 17
};

function validarId(valor) {
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validarTexto(valor) {
  return typeof valor === "string" && valor.trim().length > 0;
}

async function validarTecnico(transaccion, idUsuarioTecnico) {
  const id = validarId(idUsuarioTecnico);

  if (!id) {
    return false;
  }

  const resultado = await new sql.Request(transaccion)
    .input("id_usuario", sql.BigInt, id)
    .query(`
      SELECT DISTINCT u.id_usuario
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      INNER JOIN dbo.SIS_USUARIO_ROL ur
        ON ur.id_usuario = u.id_usuario
      INNER JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      WHERE u.id_usuario = @id_usuario
        AND u.estado_usuario = N'Activo'
        AND c.estado_colaborador = N'Activo'
        AND ur.estado_asignacion = N'Activo'
        AND (
          ur.fecha_finalizacion IS NULL
          OR ur.fecha_finalizacion > SYSDATETIME()
        )
        AND r.habilitado = 1
        AND r.es_rol_tecnico = 1;
    `);

  return resultado.recordset.length > 0;
}

async function registrarEventoIncidencia(
  transaccion,
  {
    idActivo,
    idTipoEvento,
    idUsuario,
    descripcion,
    estadoAnterior = null,
    estadoNuevo = null,
    valorNuevo = null
  }
) {
  await new sql.Request(transaccion)
    .input("id_activo", sql.BigInt, idActivo)
    .input("id_tipo_evento", sql.Int, idTipoEvento)
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("descripcion", sql.NVarChar(1000), descripcion)
    .input("estado_anterior", sql.NVarChar(50), estadoAnterior)
    .input("estado_nuevo", sql.NVarChar(50), estadoNuevo)
    .input("valor_nuevo", sql.NVarChar(500), valorNuevo)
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


// =====================================================
// CONSULTAR TÉCNICOS ACTIVOS DE SOPORTE
// =====================================================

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

    return res.json(resultado.recordset);

  } catch (error) {
    console.error(
      "Error al consultar técnicos de incidencias:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar los técnicos de soporte."
    });
  }
});


// =====================================================
// CONSULTAR INCIDENCIAS
// =====================================================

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

    return res.json(resultado.recordset);

  } catch (error) {
    console.error("Error al consultar incidencias:", error.message);

    return res.status(500).json({
      mensaje: "No se pudieron consultar las incidencias."
    });
  }
});


// =====================================================
// REGISTRAR INCIDENCIA
// =====================================================

router.post("/", async (req, res) => {
  let transaccion;
  let iniciada = false;

  try {
    const {
      id_activo,
      id_colaborador_reporta,
      id_usuario_tecnico,
      titulo,
      descripcion,
      prioridad,
      observaciones
    } = req.body || {};

    const idActivo = validarId(id_activo);
    const idUsuario = validarId(req.usuario?.id_usuario);
    const idColaborador = id_colaborador_reporta
      ? validarId(id_colaborador_reporta)
      : null;
    const idTecnico = id_usuario_tecnico
      ? validarId(id_usuario_tecnico)
      : null;

    if (
      !idActivo ||
      !idUsuario ||
      !validarTexto(titulo) ||
      !validarTexto(descripcion) ||
      !validarTexto(prioridad) ||
      (id_colaborador_reporta && !idColaborador) ||
      (id_usuario_tecnico && !idTecnico)
    ) {
      return res.status(400).json({
        mensaje: "Completa los datos obligatorios de la incidencia y verifica sus identificadores."
      });
    }

    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();
    iniciada = true;

    // Bloquear el activo mientras se registra la incidencia.
    const activoResult = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .query(`
        SELECT
          id_activo,
          numero_inventario
        FROM dbo.SIS_ACTIVO WITH (UPDLOCK, HOLDLOCK)
        WHERE id_activo = @id_activo;
      `);

    if (!activoResult.recordset.length) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(404).json({
        mensaje: "El equipo seleccionado no existe."
      });
    }

    const numeroInventario =
      activoResult.recordset[0].numero_inventario;

    // Validar técnico seleccionado.
    if (idTecnico) {
      const tecnicoValido = await validarTecnico(
        transaccion,
        idTecnico
      );

      if (!tecnicoValido) {
        await transaccion.rollback();
        iniciada = false;

        return res.status(400).json({
          mensaje: "El usuario seleccionado no es un técnico activo autorizado."
        });
      }
    }

    // Registrar incidencia.
    const resultado = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .input("id_colaborador_reporta", sql.BigInt, idColaborador)
      .input("id_usuario_registro", sql.BigInt, idUsuario)
      .input("id_usuario_tecnico", sql.BigInt, idTecnico)
      .input("titulo", sql.NVarChar(sql.MAX), titulo.trim())
      .input("descripcion", sql.NVarChar(sql.MAX), descripcion.trim())
      .input("prioridad", sql.NVarChar(50), prioridad.trim())
      .input(
        "observaciones",
        sql.NVarChar(sql.MAX),
        validarTexto(observaciones) ? observaciones.trim() : null
      )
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

    // Registrar evento en Kardex dentro de la misma transacción.
    await registrarEventoIncidencia(transaccion, {
      idActivo,
      idTipoEvento: EVENTOS_INCIDENCIA.registrada,
      idUsuario,
      descripcion:
        `Incidencia registrada: ${titulo.trim()}. Equipo: ${numeroInventario}.`,
      estadoNuevo: "Abierta",
      valorNuevo: titulo.trim()
    });

    await transaccion.commit();
    iniciada = false;

    // Recuperar incidencia creada.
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

    return res.status(201).json({
      mensaje: "Incidencia registrada y movimiento agregado al Kardex.",
      incidencia: incidenciaCreada.recordset[0]
    });

  } catch (error) {
    if (iniciada && transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir registro de incidencia:",
          errorRollback.message
        );
      }
    }

    console.error("Error al registrar incidencia:", error.message);

    return res.status(500).json({
      mensaje: "No se pudo registrar la incidencia."
    });
  }
});


// =====================================================
// ACTUALIZAR INCIDENCIA
// =====================================================

router.put("/:id", async (req, res) => {
  let transaccion;
  let iniciada = false;

  try {
    const id = validarId(req.params.id);
    const idUsuario = validarId(req.usuario?.id_usuario);

    const {
      estado_incidencia,
      solucion
    } = req.body || {};

    if (!id || !idUsuario) {
      return res.status(400).json({
        mensaje: "El identificador de la incidencia o usuario no es válido."
      });
    }

    const estadosPermitidos = [
      "Abierta",
      "En proceso",
      "Cerrada",
      "Cancelada"
    ];

    if (!estadosPermitidos.includes(estado_incidencia)) {
      return res.status(400).json({
        mensaje: "El estado de la incidencia no es válido."
      });
    }

    if (
      estado_incidencia === "Cerrada" &&
      !validarTexto(solucion)
    ) {
      return res.status(400).json({
        mensaje: "Debes registrar la solución antes de cerrar."
      });
    }

    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();
    iniciada = true;

    // Consultar y bloquear la incidencia.
    const anteriorResult = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          i.id_incidencia,
          i.id_activo,
          i.estado_incidencia,
          i.titulo,
          a.numero_inventario
        FROM dbo.SIS_INCIDENCIA i WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_ACTIVO a
          ON a.id_activo = i.id_activo
        WHERE i.id_incidencia = @id;
      `);

    if (!anteriorResult.recordset.length) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(404).json({
        mensaje: "No se encontró la incidencia."
      });
    }

    const incidenciaAnterior = anteriorResult.recordset[0];

    const estadoAnterior =
      incidenciaAnterior.estado_incidencia;

    const idActivo = incidenciaAnterior.id_activo;
    const numeroInventario = incidenciaAnterior.numero_inventario;
    const titulo = incidenciaAnterior.titulo;

    const cambioEstado =
      estadoAnterior !== estado_incidencia;

    // Actualizar incidencia.
    await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .input(
        "estado_incidencia",
        sql.NVarChar(30),
        estado_incidencia
      )
      .input(
        "solucion",
        sql.NVarChar(sql.MAX),
        validarTexto(solucion) ? solucion.trim() : null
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

    // Seleccionar el evento correspondiente a la transición.
    let idTipoEvento = null;

    if (cambioEstado) {
      if (estado_incidencia === "En proceso") {
        idTipoEvento = EVENTOS_INCIDENCIA.enProceso;
      } else if (estado_incidencia === "Cerrada") {
        idTipoEvento = EVENTOS_INCIDENCIA.cerrada;
      } else if (estado_incidencia === "Cancelada") {
        idTipoEvento = EVENTOS_INCIDENCIA.cancelada;
      }
    }

    // No se genera evento si el estado no cambió.
    // Tampoco se inventa un tipo de evento para reabrir.
    if (idTipoEvento !== null) {
      await registrarEventoIncidencia(transaccion, {
        idActivo,
        idTipoEvento,
        idUsuario,
        descripcion:
          `Incidencia ${estado_incidencia.toLowerCase()}: ${titulo}. Equipo: ${numeroInventario}.`,
        estadoAnterior,
        estadoNuevo: estado_incidencia,
        valorNuevo: titulo
      });
    }

    await transaccion.commit();
    iniciada = false;

    // Recuperar incidencia actualizada.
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

    return res.json({
      mensaje: cambioEstado
        ? "Incidencia actualizada correctamente."
        : "Incidencia actualizada. No hubo cambio de estado y no se generó un movimiento.",
      incidencia: incidenciaActualizada.recordset[0]
    });

  } catch (error) {
    if (iniciada && transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir actualización de incidencia:",
          errorRollback.message
        );
      }
    }

    console.error("Error al actualizar incidencia:", error.message);

    return res.status(500).json({
      mensaje: "No se pudo actualizar la incidencia."
    });
  }
});

module.exports = router;
