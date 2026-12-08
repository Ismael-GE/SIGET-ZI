const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");
console.log("RUTAS DE MANTENIMIENTO CARGADAS:", __filename);

// Consultar cuentas activas autorizadas como técnicos de soporte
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
    console.log("BASE DE DATOS:", (await pool.request().query("SELECT DB_NAME() AS bd")).recordset[0].bd);
    console.log("TÉCNICOS ENCONTRADOS:", resultado.recordset);
    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar técnicos:", error);
    return res.status(500).json({
      mensaje: "No fue posible consultar los técnicos de soporte."
    });
  }
});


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
      tipo_mantenimiento,
      id_proveedor,
      id_tecnico_interno,
      modalidad,
      estado_mantenimiento,
      fecha_solicitud,
      falla_reportada
    } = req.body;

    if (
      !id_activo ||
      !tipo_mantenimiento ||
      !modalidad ||
      !fecha_solicitud
    ) {
      return res.status(400).json({
        mensaje: "Faltan datos obligatorios para registrar el mantenimiento."
      });
    }

    const pool = await sql.connect();
    const estadoActivo = await pool.request()
      .input("id_activo", sql.BigInt, Number(id_activo))
      .query(`
        SELECT e.permite_mantenimiento
        FROM dbo.SIS_ACTIVO a
        INNER JOIN dbo.CAT_ESTADO_ACTIVO e ON e.id_estado_activo=a.id_estado_activo
        WHERE a.id_activo=@id_activo;
      `);
    if (!estadoActivo.recordset.length) {
      return res.status(404).json({ mensaje: "No se encontró el activo seleccionado." });
    }
    if (!estadoActivo.recordset[0].permite_mantenimiento) {
      return res.status(409).json({ mensaje: "El estado actual del activo no permite registrar mantenimiento." });
    }

    const tipoCatalogo = await pool.request()
      .input("nombre_tipo", sql.NVarChar(100), tipo_mantenimiento)
      .query(`SELECT TOP (1) id_tipo_mantenimiento FROM dbo.CAT_TIPO_MANTENIMIENTO WHERE nombre=@nombre_tipo AND habilitado=1;`);
    if (!tipoCatalogo.recordset.length) {
      return res.status(400).json({ mensaje: `No existe el tipo de mantenimiento habilitado '${tipo_mantenimiento}' en CAT_TIPO_MANTENIMIENTO.` });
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
        ${tipoCatalogo.recordset[0].id_tipo_mantenimiento},
        ${id_proveedor || null},
        ${id_tecnico_interno || null},
        ${req.usuario.id_usuario},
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
router.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensaje: "Identificador de mantenimiento no válido." });
  const b = req.body;
  let transaction;
  try {
    const pool = await sql.connect();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const actual = await new sql.Request(transaction).input("id", sql.BigInt, id).query(`
      SELECT m.id_mantenimiento,m.id_activo,m.estado_mantenimiento,a.numero_inventario,e.nombre AS estado_activo
      FROM dbo.SIS_MANTENIMIENTO m
      INNER JOIN dbo.SIS_ACTIVO a ON a.id_activo=m.id_activo
      INNER JOIN dbo.CAT_ESTADO_ACTIVO e ON e.id_estado_activo=a.id_estado_activo
      WHERE m.id_mantenimiento=@id;
    `);
    if (!actual.recordset.length) {
      await transaction.rollback();
      return res.status(404).json({ mensaje: "No se encontró el mantenimiento." });
    }
    
const registro = actual.recordset[0];

// ==========================================
// VALIDAR TÉCNICO RESPONSABLE
// ==========================================

if (
  Object.prototype.hasOwnProperty.call(b, "id_tecnico_interno") &&
  b.id_tecnico_interno !== null &&
  b.id_tecnico_interno !== ""
) {
  const idTecnico = Number(b.id_tecnico_interno);

  if (!Number.isSafeInteger(idTecnico) || idTecnico <= 0) {
    await transaction.rollback();

    return res.status(400).json({
      mensaje: "El identificador del técnico no es válido.",
    });
  }

  const tecnicoValido = await new sql.Request(transaction)
    .input("id_colaborador", sql.BigInt, idTecnico)
    .query(`
      SELECT TOP (1)
        u.id_usuario,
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

  if (!tecnicoValido.recordset.length) {
    await transaction.rollback();

    return res.status(400).json({
      mensaje:
        "No se puede asignar el mantenimiento. El colaborador no tiene una cuenta activa con un rol técnico de soporte habilitado.",
    });
  }
}


    // ==========================================
    // ACTUALIZAR REGISTRO DE MANTENIMIENTO
    // ==========================================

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
      numero_factura: { tipo: sql.NVarChar(sql.MAX) },
    };

    const camposActualizar = Object.keys(camposPermitidos)
      .filter(campo => Object.prototype.hasOwnProperty.call(b, campo));

    if (camposActualizar.length > 0) {
      const solicitud = new sql.Request(transaction);

      const asignaciones = camposActualizar.map((campo, indice) => {
        const parametro = `valor${indice}`;

        solicitud.input(
          parametro,
          camposPermitidos[campo].tipo,
          b[campo] === "" ? null : b[campo]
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


    let estadoActivoNuevo = null;
    if (b.estado_mantenimiento === "En proceso") estadoActivoNuevo = "En mantenimiento";
    if (b.estado_mantenimiento === "Finalizado") estadoActivoNuevo = b.resultado === "Dañado" ? "En mantenimiento" : "Disponible";

    if (estadoActivoNuevo) {
      if (b.estado_mantenimiento === "En proceso" && registro.estado_activo !== "En mantenimiento") {
        const permite = await new sql.Request(transaction).input("id_activo", sql.BigInt, registro.id_activo)
          .query(`SELECT e.permite_mantenimiento FROM dbo.SIS_ACTIVO a INNER JOIN dbo.CAT_ESTADO_ACTIVO e ON e.id_estado_activo=a.id_estado_activo WHERE a.id_activo=@id_activo;`);
        if (!permite.recordset[0]?.permite_mantenimiento) throw new Error("El estado actual del activo no permite mantenimiento.");
      }
      const estadoCatalogo = await new sql.Request(transaction).input("nombre", sql.NVarChar(50), estadoActivoNuevo)
        .query(`SELECT TOP (1) id_estado_activo FROM dbo.CAT_ESTADO_ACTIVO WHERE nombre=@nombre AND habilitado=1;`);
      if (!estadoCatalogo.recordset.length) throw new Error(`Falta el estado habilitado '${estadoActivoNuevo}' en CAT_ESTADO_ACTIVO.`);
      await new sql.Request(transaction).input("id_activo", sql.BigInt, registro.id_activo)
        .input("id_estado_activo", sql.BigInt, estadoCatalogo.recordset[0].id_estado_activo)
        .query(`UPDATE dbo.SIS_ACTIVO SET id_estado_activo=@id_estado_activo WHERE id_activo=@id_activo;`);

      const tipoEvento = await new sql.Request(transaction).query(`SELECT TOP (1) id_tipo_evento FROM dbo.CAT_TIPO_EVENTO WHERE habilitado=1 AND nombre LIKE N'%manten%';`);
      if (!tipoEvento.recordset.length) throw new Error("Falta un tipo de evento habilitado relacionado con mantenimiento en CAT_TIPO_EVENTO.");
      await new sql.Request(transaction)
        .input("id_activo", sql.BigInt, registro.id_activo)
        .input("id_tipo_evento", sql.BigInt, tipoEvento.recordset[0].id_tipo_evento)
        .input("id_usuario", sql.BigInt, req.usuario.id_usuario)
        .input("descripcion", sql.NVarChar(1000), `Mantenimiento ${b.estado_mantenimiento?.toLowerCase()} del activo ${registro.numero_inventario}`)
        .input("anterior", sql.NVarChar(50), registro.estado_activo)
        .input("nuevo", sql.NVarChar(50), estadoActivoNuevo)
        .input("observaciones", sql.NVarChar(1000), b.observaciones || null)
        .query(`INSERT INTO dbo.SIS_EVENTO_ACTIVO (id_activo,id_tipo_evento,id_usuario,fecha_evento,descripcion,estado_anterior,estado_nuevo,observaciones)
          VALUES (@id_activo,@id_tipo_evento,@id_usuario,SYSDATETIME(),@descripcion,@anterior,@nuevo,@observaciones);`);
    }

    await transaction.commit();
    return res.json({ mensaje: "Mantenimiento actualizado correctamente." });
  } catch (error) {
    if (transaction) { try { await transaction.rollback(); } catch {} }
    console.error("Error al actualizar mantenimiento:", error.message);
    return res.status(500).json({ mensaje: error.message || "No fue posible actualizar el mantenimiento." });
  }
});

module.exports = router;
