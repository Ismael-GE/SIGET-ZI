
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// Consultar mantenimientos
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
      ORDER BY m.id_mantenimiento DESC
    `);

    res.json(resultado.recordset);

  } catch (error) {
    console.error("Error al consultar mantenimientos:", error);
    res.status(500).json({
      mensaje: "Error al consultar los mantenimientos."
    });
  }
});

// Registrar mantenimiento
router.post("/", async (req, res) => {
  try {
    const {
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
    } = req.body;

    if (
      !id_activo ||
      !id_tipo_mantenimiento ||
      !id_usuario_registro ||
      !modalidad ||
      !fecha_solicitud
    ) {
      return res.status(400).json({
        mensaje: "Faltan datos obligatorios para registrar el mantenimiento."
      });
    }

    const resultado = await sql.query`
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
        ${id_activo},
        ${id_incidencia || null},
        ${id_tipo_mantenimiento},
        ${id_proveedor || null},
        ${id_tecnico_interno || null},
        ${id_usuario_registro},
        ${modalidad},
        ${estado_mantenimiento || "Pendiente"},
        ${fecha_solicitud},
        ${falla_reportada || null}
      )
    `;

    res.status(201).json({
      mensaje: "Mantenimiento registrado correctamente.",
      id_mantenimiento: resultado.recordset[0].id_mantenimiento
    });

  } catch (error) {
    console.error("Error al registrar mantenimiento:", error);
    res.status(500).json({
      mensaje: "Error al registrar el mantenimiento."
    });
  }
});

// Actualizar mantenimiento

// Actualizar mantenimiento
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      id_tecnico_interno,
      id_proveedor,
      modalidad,
      estado_mantenimiento,
      fecha_inicio,
      fecha_finalizacion,
      diagnostico,
      actividades_realizadas,
      resultado,
      observaciones,
      numero_orden_servicio,
      numero_factura
    } = req.body;

    const resultadoActualizacion = await sql.query`
      UPDATE dbo.SIS_MANTENIMIENTO
      SET
        id_tecnico_interno = COALESCE(${id_tecnico_interno ?? null}, id_tecnico_interno),
        id_proveedor = COALESCE(${id_proveedor ?? null}, id_proveedor),
        modalidad = COALESCE(${modalidad ?? null}, modalidad),
        estado_mantenimiento = COALESCE(${estado_mantenimiento ?? null}, estado_mantenimiento),
        fecha_inicio = COALESCE(${fecha_inicio ?? null}, fecha_inicio),
        fecha_finalizacion = COALESCE(${fecha_finalizacion ?? null}, fecha_finalizacion),
        diagnostico = COALESCE(${diagnostico ?? null}, diagnostico),
        actividades_realizadas = COALESCE(${actividades_realizadas ?? null}, actividades_realizadas),
        resultado = COALESCE(${resultado ?? null}, resultado),
        observaciones = COALESCE(${observaciones ?? null}, observaciones),
        numero_orden_servicio = COALESCE(${numero_orden_servicio ?? null}, numero_orden_servicio),
        numero_factura = COALESCE(${numero_factura ?? null}, numero_factura)
      WHERE id_mantenimiento = ${id}
    `;

    if (resultadoActualizacion.rowsAffected[0] === 0) {
      return res.status(404).json({
        mensaje: "No se encontró el mantenimiento."
      });
    }

    res.json({
      mensaje: "Mantenimiento actualizado correctamente."
    });

  } catch (error) {
    console.error("Error al actualizar mantenimiento:", error);
    res.status(500).json({
      mensaje: "Error al actualizar el mantenimiento."
    });
  }
});

module.exports = router;
