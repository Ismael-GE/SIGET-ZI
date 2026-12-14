
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// =====================================================
// TIPOS DE EVENTO CONFIRMADOS EN CAT_TIPO_EVENTO
// =====================================================

const EVENTOS_MANTENIMIENTO = {
  preventivo: 6,
  correctivo: 7,
  reparacion: 8
};

// =====================================================
// FUNCIONES AUXILIARES
// =====================================================

function validarId(valor) {
  const id = Number(valor);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizarClave(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function obtenerTipoEvento(nombreTipo) {
  const nombre = normalizarClave(nombreTipo);

  if (nombre.includes("preventivo")) {
    return EVENTOS_MANTENIMIENTO.preventivo;
  }

  if (nombre.includes("correctivo")) {
    return EVENTOS_MANTENIMIENTO.correctivo;
  }

  if (
    nombre.includes("reparacion") ||
    nombre.includes("reparar")
  ) {
    return EVENTOS_MANTENIMIENTO.reparacion;
  }

  throw new Error(
    `El tipo de mantenimiento '${nombreTipo}' no tiene un tipo de evento Kardex definido.`
  );
}

async function validarTecnico(transaccion, idTecnico) {
  if (!idTecnico) return null;

  const id = validarId(idTecnico);

  if (!id) {
    return "El identificador del técnico no es válido.";
  }

  const resultado = await new sql.Request(transaccion)
    .input("id_colaborador", sql.BigInt, id)
    .query(`
      SELECT TOP (1)
        c.id_colaborador
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      INNER JOIN dbo.SIS_USUARIO_ROL ur
        ON ur.id_usuario = u.id_usuario
      INNER JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      WHERE c.id_colaborador = @id_colaborador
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

  if (!resultado.recordset.length) {
    return "El colaborador no tiene una cuenta activa con un rol técnico de soporte habilitado.";
  }

  return null;
}

async function registrarEventoMantenimiento(
  transaccion,
  {
    idActivo,
    idTipoEvento,
    idUsuario,
    descripcion,
    estadoAnterior = null,
    estadoNuevo = null,
    observaciones = null
  }
) {
  await new sql.Request(transaccion)
    .input("id_activo", sql.BigInt, idActivo)
    .input("id_tipo_evento", sql.Int, idTipoEvento)
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("descripcion", sql.NVarChar(1000), descripcion)
    .input("estado_anterior", sql.NVarChar(50), estadoAnterior)
    .input("estado_nuevo", sql.NVarChar(50), estadoNuevo)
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
        @id_activo,
        @id_tipo_evento,
        @id_usuario,
        SYSDATETIME(),
        @descripcion,
        @estado_anterior,
        @estado_nuevo,
        @observaciones
      );
    `);
}


// =====================================================
// CONSULTAR TÉCNICOS AUTORIZADOS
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
    console.error("Error al consultar técnicos:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar los técnicos de soporte."
    });
  }
});


// =====================================================
// CONSULTAR MANTENIMIENTOS
// =====================================================

router.get("/", async (req, res) => {
  try {
    const resultado = await sql.query(`
      SELECT
        m.id_mantenimiento,
        m.id_activo,
        a.numero_inventario,
        m.id_incidencia,
        m.id_tipo_mantenimiento,
        tm.nombre AS tipo_mantenimiento,
        m.id_proveedor,
        p.razon_social AS proveedor,
        m.id_tecnico_interno,
        c.nombre AS nombre_tecnico,
        c.apellidos AS apellidos_tecnico,
        m.id_usuario_registro,
        m.modalidad,
        m.estado_mantenimiento,
        m.fecha_solicitud,
        m.fecha_inicio,
        m.fecha_finalizacion,
        m.falla_reportada,
        m.diagnostico,
        m.actividades_realizadas,
        m.resultado,
        m.observaciones,
        m.numero_orden_servicio,
        m.numero_factura
      FROM dbo.SIS_MANTENIMIENTO m
      INNER JOIN dbo.SIS_ACTIVO a
        ON m.id_activo = a.id_activo
      INNER JOIN dbo.CAT_TIPO_MANTENIMIENTO tm
        ON m.id_tipo_mantenimiento = tm.id_tipo_mantenimiento
      LEFT JOIN dbo.SIS_PROVEEDOR p
        ON m.id_proveedor = p.id_proveedor
      LEFT JOIN dbo.SIS_COLABORADOR c
        ON m.id_tecnico_interno = c.id_colaborador
      ORDER BY m.id_mantenimiento DESC;
    `);

    return res.json(resultado.recordset);

  } catch (error) {
    console.error("Error al consultar mantenimientos:", error.message);

    return res.status(500).json({
      mensaje: "Error al consultar los mantenimientos."
    });
  }
});


// =====================================================
// REGISTRAR MANTENIMIENTO
// =====================================================

router.post("/", async (req, res) => {
  let transaccion;
  let iniciada = false;

  try {
    const {
      id_activo,
      id_incidencia,
      tipo_mantenimiento,
      id_proveedor,
      id_tecnico_interno,
      modalidad,
      estado_mantenimiento,
      fecha_solicitud,
      falla_reportada
    } = req.body || {};

    const idActivo = validarId(id_activo);
    const idUsuario = validarId(req.usuario?.id_usuario);

    if (!idActivo || !idUsuario || !tipo_mantenimiento ||
        !modalidad || !fecha_solicitud) {
      return res.status(400).json({
        mensaje: "Faltan datos obligatorios o alguno no es válido."
      });
    }

    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();
    iniciada = true;

    // Bloquear el activo durante la operación.
    const activo = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .query(`
        SELECT
          a.id_activo,
          e.permite_mantenimiento
        FROM dbo.SIS_ACTIVO a WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.CAT_ESTADO_ACTIVO e
          ON e.id_estado_activo = a.id_estado_activo
        WHERE a.id_activo = @id_activo;
      `);

    if (!activo.recordset.length) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(404).json({
        mensaje: "No se encontró el activo seleccionado."
      });
    }

    if (!activo.recordset[0].permite_mantenimiento) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(409).json({
        mensaje: "El estado actual del activo no permite registrar mantenimiento."
      });
    }

    const tipoCatalogo = await new sql.Request(transaccion)
      .input("nombre_tipo", sql.NVarChar(100), tipo_mantenimiento)
      .query(`
        SELECT TOP (1)
          id_tipo_mantenimiento,
          nombre
        FROM dbo.CAT_TIPO_MANTENIMIENTO
        WHERE nombre = @nombre_tipo
          AND habilitado = 1;
      `);

    if (!tipoCatalogo.recordset.length) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(400).json({
        mensaje: `No existe el tipo de mantenimiento habilitado '${tipo_mantenimiento}'.`
      });
    }

    const tipo = tipoCatalogo.recordset[0];
    const idTipoEvento = obtenerTipoEvento(tipo.nombre);

    const errorTecnico = await validarTecnico(
      transaccion,
      id_tecnico_interno
    );

    if (errorTecnico) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(400).json({
        mensaje: errorTecnico
      });
    }

    const resultado = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .input("id_incidencia", sql.BigInt, validarId(id_incidencia))
      .input("id_tipo_mantenimiento", sql.BigInt, tipo.id_tipo_mantenimiento)
      .input("id_proveedor", sql.BigInt, validarId(id_proveedor))
      .input("id_tecnico_interno", sql.BigInt, validarId(id_tecnico_interno))
      .input("id_usuario_registro", sql.BigInt, idUsuario)
      .input("modalidad", sql.NVarChar(sql.MAX), modalidad)
      .input("estado_mantenimiento", sql.NVarChar(sql.MAX), estado_mantenimiento || "Pendiente")
      .input("fecha_solicitud", sql.DateTime2, fecha_solicitud)
      .input("falla_reportada", sql.NVarChar(sql.MAX), falla_reportada || null)
      .query(`
        INSERT INTO dbo.SIS_MANTENIMIENTO (
          id_activo,
          id_incidencia,
          id_tipo_mantenimiento,
          id_proveedor,
          id_tecnico_interno,
          id_usuario_registro,
          modalidad,
          estado_mantenimiento,
          fecha_solicitud,
          falla_reportada
        )
        OUTPUT INSERTED.id_mantenimiento
        VALUES (
          @id_activo,
          @id_incidencia,
          @id_tipo_mantenimiento,
          @id_proveedor,
          @id_tecnico_interno,
          @id_usuario_registro,
          @modalidad,
          @estado_mantenimiento,
          @fecha_solicitud,
          @falla_reportada
        );
      `);

    const idMantenimiento =
      resultado.recordset[0].id_mantenimiento;

    await registrarEventoMantenimiento(transaccion, {
      idActivo,
      idTipoEvento,
      idUsuario,
      descripcion: `Se registró un mantenimiento ${tipo.nombre.toLowerCase()}.`,
      observaciones:
        `Mantenimiento ID ${idMantenimiento}. ` +
        `Estado inicial: ${estado_mantenimiento || "Pendiente"}.`
    });

    await transaccion.commit();
    iniciada = false;

    return res.status(201).json({
      mensaje: "Mantenimiento registrado correctamente.",
      id_mantenimiento: idMantenimiento
    });

  } catch (error) {
    if (iniciada && transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir registro:", errorRollback.message);
      }
    }

    console.error("Error al registrar mantenimiento:", error.message);

    return res.status(500).json({
      mensaje: error.message || "Error al registrar el mantenimiento."
    });
  }
});


// =====================================================
// ACTUALIZAR MANTENIMIENTO
// =====================================================

router.put("/:id", async (req, res) => {
  let transaccion;
  let iniciada = false;

  try {
    const id = validarId(req.params.id);
    const idUsuario = validarId(req.usuario?.id_usuario);
    const b = req.body || {};

    if (!id || !idUsuario) {
      return res.status(400).json({
        mensaje: "El identificador del mantenimiento o usuario no es válido."
      });
    }

    const pool = await sql.connect();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();
    iniciada = true;

    // Consultar y bloquear el mantenimiento y su activo.
    const actual = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          m.id_mantenimiento,
          m.id_activo,
          m.id_tipo_mantenimiento,
          m.estado_mantenimiento,
          m.resultado,
          m.observaciones,
          a.numero_inventario,
          e.nombre AS estado_activo,
          tm.nombre AS tipo_mantenimiento
        FROM dbo.SIS_MANTENIMIENTO m WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_ACTIVO a WITH (UPDLOCK, HOLDLOCK)
          ON a.id_activo = m.id_activo
        INNER JOIN dbo.CAT_ESTADO_ACTIVO e
          ON e.id_estado_activo = a.id_estado_activo
        INNER JOIN dbo.CAT_TIPO_MANTENIMIENTO tm
          ON tm.id_tipo_mantenimiento = m.id_tipo_mantenimiento
        WHERE m.id_mantenimiento = @id;
      `);

    if (!actual.recordset.length) {
      await transaccion.rollback();
      iniciada = false;

      return res.status(404).json({
        mensaje: "No se encontró el mantenimiento."
      });
    }

    const registro = actual.recordset[0];

    // Validar técnico cuando se modifica el responsable.
    if (
      Object.prototype.hasOwnProperty.call(b, "id_tecnico_interno") &&
      b.id_tecnico_interno !== null &&
      b.id_tecnico_interno !== ""
    ) {
      const errorTecnico = await validarTecnico(
        transaccion,
        b.id_tecnico_interno
      );

      if (errorTecnico) {
        await transaccion.rollback();
        iniciada = false;

        return res.status(400).json({
          mensaje: errorTecnico
        });
      }
    }

    // Campos que pueden actualizarse.
    const camposPermitidos = {
      id_tecnico_interno: { tipo: sql.BigInt },
      modalidad: { tipo: sql.NVarChar(sql.MAX) },
      estado_mantenimiento: { tipo: sql.NVarChar(sql.MAX) },
      fecha_inicio: { tipo: sql.DateTime2 },
      fecha_finalizacion: { tipo: sql.DateTime2 },
      falla_reportada: { tipo: sql.NVarChar(sql.MAX) },
      diagnostico: { tipo: sql.NVarChar(sql.MAX) },
      actividades_realizadas: { tipo: sql.NVarChar(sql.MAX) },
      resultado: { tipo: sql.NVarChar(sql.MAX) },
      observaciones: { tipo: sql.NVarChar(sql.MAX) },
      numero_orden_servicio: { tipo: sql.NVarChar(sql.MAX) },
      numero_factura: { tipo: sql.NVarChar(sql.MAX) }
    };

    const camposActualizar = Object.keys(camposPermitidos)
      .filter(campo =>
        Object.prototype.hasOwnProperty.call(b, campo)
      );

    if (camposActualizar.length > 0) {
      const solicitud = new sql.Request(transaccion);

      const asignaciones = camposActualizar.map((campo, indice) => {
        const parametro = `valor${indice}`;
        let valor = b[campo];

        if (valor === "") {
          valor = null;
        }

        solicitud.input(
          parametro,
          camposPermitidos[campo].tipo,
          valor
        );

        return `${campo} = @${parametro}`;
      });

      solicitud.input("id_mantenimiento", sql.BigInt, id);

      await solicitud.query(`
        UPDATE dbo.SIS_MANTENIMIENTO
        SET ${asignaciones.join(", ")}
        WHERE id_mantenimiento = @id_mantenimiento;
      `);
    }

    // Obtener los valores efectivos después de la actualización.
    const estadoMantenimientoNuevo =
      Object.prototype.hasOwnProperty.call(b, "estado_mantenimiento")
        ? b.estado_mantenimiento
        : registro.estado_mantenimiento;

    const resultadoNuevo =
      Object.prototype.hasOwnProperty.call(b, "resultado")
        ? b.resultado
        : registro.resultado;

    const observacionesNuevas =
      Object.prototype.hasOwnProperty.call(b, "observaciones")
        ? b.observaciones
        : registro.observaciones;

    const cambioEstadoMantenimiento =
      estadoMantenimientoNuevo !== registro.estado_mantenimiento;

    const cambioResultado =
      resultadoNuevo !== registro.resultado;

    // Determinar si corresponde cambiar el estado del activo.
    let estadoActivoObjetivo = null;

    if (
      estadoMantenimientoNuevo === "En proceso" &&
      cambioEstadoMantenimiento
    ) {
      estadoActivoObjetivo = "En mantenimiento";
    }

    if (
      estadoMantenimientoNuevo === "Finalizado" &&
      (cambioEstadoMantenimiento || cambioResultado)
    ) {
      estadoActivoObjetivo =
        resultadoNuevo === "Dañado"
          ? "En mantenimiento"
          : "Disponible";
    }

    let estadoActivoAnterior = null;
    let estadoActivoNuevo = null;

    if (
      estadoActivoObjetivo &&
      estadoActivoObjetivo !== registro.estado_activo
    ) {
      if (
        estadoMantenimientoNuevo === "En proceso" &&
        registro.estado_activo !== "En mantenimiento"
      ) {
        const permite = await new sql.Request(transaccion)
          .input("id_activo", sql.BigInt, registro.id_activo)
          .query(`
            SELECT e.permite_mantenimiento
            FROM dbo.SIS_ACTIVO a
            INNER JOIN dbo.CAT_ESTADO_ACTIVO e
              ON e.id_estado_activo = a.id_estado_activo
            WHERE a.id_activo = @id_activo;
          `);

        if (!permite.recordset[0]?.permite_mantenimiento) {
          throw new Error(
            "El estado actual del activo no permite mantenimiento."
          );
        }
      }

      const estadoCatalogo = await new sql.Request(transaccion)
        .input("nombre", sql.NVarChar(50), estadoActivoObjetivo)
        .query(`
          SELECT TOP (1) id_estado_activo
          FROM dbo.CAT_ESTADO_ACTIVO
          WHERE nombre = @nombre
            AND habilitado = 1;
        `);

      if (!estadoCatalogo.recordset.length) {
        throw new Error(
          `No existe el estado habilitado '${estadoActivoObjetivo}' en CAT_ESTADO_ACTIVO.`
        );
      }

      await new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, registro.id_activo)
        .input(
          "id_estado_activo",
          sql.BigInt,
          estadoCatalogo.recordset[0].id_estado_activo
        )
        .query(`
          UPDATE dbo.SIS_ACTIVO
          SET id_estado_activo = @id_estado_activo
          WHERE id_activo = @id_activo;
        `);

      estadoActivoAnterior = registro.estado_activo;
      estadoActivoNuevo = estadoActivoObjetivo;
    }

    // Registrar Kardex solamente cuando cambie el mantenimiento
    // o cuando realmente cambie el estado del activo.
    const cambioEstadoActivo =
      estadoActivoAnterior !== null &&
      estadoActivoNuevo !== null;

    if (cambioEstadoMantenimiento || cambioEstadoActivo) {
      const idTipoEvento = obtenerTipoEvento(
        registro.tipo_mantenimiento
      );

      const descripcion =
        `Se actualizó el mantenimiento ${registro.tipo_mantenimiento.toLowerCase()} del activo ${registro.numero_inventario}.`;

      const observacionesEvento = [
        `Mantenimiento ID ${id}.`,
        `Estado del mantenimiento: ${registro.estado_mantenimiento} → ${estadoMantenimientoNuevo}.`,
        cambioEstadoActivo
          ? `Estado del activo: ${estadoActivoAnterior} → ${estadoActivoNuevo}.`
          : null,
        observacionesNuevas
          ? `Observaciones: ${observacionesNuevas}`
          : null
      ].filter(Boolean).join(" ");

      await registrarEventoMantenimiento(transaccion, {
        idActivo: registro.id_activo,
        idTipoEvento,
        idUsuario,
        descripcion,
        estadoAnterior: estadoActivoAnterior,
        estadoNuevo: estadoActivoNuevo,
        observaciones: observacionesEvento
      });
    }

    await transaccion.commit();
    iniciada = false;

    return res.json({
      mensaje: "Mantenimiento actualizado correctamente."
    });

  } catch (error) {
    if (iniciada && transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir actualización:",
          errorRollback.message
        );
      }
    }

    console.error("Error al actualizar mantenimiento:", error.message);

    return res.status(500).json({
      mensaje: error.message || "No fue posible actualizar el mantenimiento."
    });
  }
});

module.exports = router;
