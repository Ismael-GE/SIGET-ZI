const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const { connectDB, sql } = require("../config/database");


// CIFRADO Y DESCIFRADO DE CLAVES DE LICENCIA


function claveCifrado() {
  const valor = process.env.DATA_ENCRYPTION_KEY || "";

  if (!/^[a-fA-F0-9]{64}$/.test(valor)) {
    throw new Error(
      "DATA_ENCRYPTION_KEY debe ser una cadena hexadecimal de 64 caracteres."
    );
  }

  return Buffer.from(valor, "hex");
}

function cifrar(valor) {
  if (!valor) return null;

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    claveCifrado(),
    iv
  );

  const contenido = Buffer.concat([
    cipher.update(String(valor), "utf8"),
    cipher.final(),
  ]);

  return [
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    contenido.toString("base64"),
  ].join(".");
}

function descifrar(valor) {
  if (!valor || typeof valor !== "string") {
    throw new Error("No existe una clave de licencia para descifrar.");
  }

  const partes = valor.split(".");

  if (partes.length !== 3) {
    throw new Error("El formato de la clave cifrada no es válido.");
  }

  const iv = Buffer.from(partes[0], "base64");
  const etiqueta = Buffer.from(partes[1], "base64");
  const contenido = Buffer.from(partes[2], "base64");

  if (
    iv.length !== 12 ||
    etiqueta.length !== 16 ||
    contenido.length === 0
  ) {
    throw new Error("Los datos de la clave cifrada no son válidos.");
  }

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    claveCifrado(),
    iv
  );

  decipher.setAuthTag(etiqueta);

  const texto = Buffer.concat([
    decipher.update(contenido),
    decipher.final(),
  ]);

  return texto.toString("utf8");
}


// AUDITORÍA DE CONSULTA DE CLAVES


async function registrarAuditoriaClave(
  pool,
  idUsuario,
  idInstalacion,
  direccionIp,
  resultado,
  descripcion
) {
  await pool.request()
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("modulo", sql.NVarChar(80), "Instalaciones de software")
    .input("accion", sql.NVarChar(100), "Visualizar clave de licencia")
    .input("tabla_afectada", sql.NVarChar(128), "SIS_INSTALACION_SOFTWARE")
    .input("id_registro_afectado", sql.BigInt, idInstalacion)
    .input("descripcion", sql.NVarChar(1000), descripcion)
    .input("resultado", sql.NVarChar(30), resultado)
    .input("direccion_ip", sql.VarChar(45), direccionIp || null)
    .query(`
      INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD (
        id_usuario,
        fecha_hora,
        modulo,
        accion,
        tabla_afectada,
        id_registro_afectado,
        descripcion,
        resultado,
        direccion_ip
      )
      VALUES (
        @id_usuario,
        SYSDATETIME(),
        @modulo,
        @accion,
        @tabla_afectada,
        @id_registro_afectado,
        @descripcion,
        @resultado,
        @direccion_ip
      );
    `);
}

// VALIDACIONES DE INSTALACIONES


function fechaValida(fecha) {
  if (!fecha) return false;

  const valor = String(fecha);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const fechaUTC = new Date(`${valor}T00:00:00Z`);

  return (
    !Number.isNaN(fechaUTC.getTime()) &&
    fechaUTC.toISOString().slice(0, 10) === valor
  );
}

function validarDatosInstalacion(b, idActivo) {
  if (
    !Number.isSafeInteger(idActivo) ||
    idActivo <= 0 ||
    typeof b.nombre !== "string" ||
    !b.nombre.trim() ||
    !b.fecha_instalacion ||
    !b.estado_instalacion
  ) {
    return "Activo, nombre, fecha de instalación y estado son obligatorios.";
  }

  if (!fechaValida(b.fecha_instalacion)) {
    return "La fecha de instalación no es válida.";
  }

  if (
    b.fecha_vencimiento &&
    !fechaValida(b.fecha_vencimiento)
  ) {
    return "La fecha de vencimiento no es válida.";
  }

  if (
    b.fecha_retiro &&
    !fechaValida(b.fecha_retiro)
  ) {
    return "La fecha de retiro no es válida.";
  }

  if (
    b.fecha_vencimiento &&
    b.fecha_vencimiento < b.fecha_instalacion
  ) {
    return "El vencimiento no puede ser anterior a la instalación.";
  }

  if (
    b.fecha_retiro &&
    b.fecha_retiro < b.fecha_instalacion
  ) {
    return "El retiro no puede ser anterior a la instalación.";
  }

  if (!["Activa", "Retirada"].includes(b.estado_instalacion)) {
    return "El estado debe ser Activa o Retirada.";
  }

  if (
    b.estado_instalacion === "Retirada" &&
    !b.fecha_retiro
  ) {
    return "Una instalación retirada requiere fecha de retiro.";
  }

  if (
    b.estado_instalacion === "Activa" &&
    b.fecha_retiro
  ) {
    return "Una instalación activa no debe tener fecha de retiro.";
  }

  return null;
}


// VISUALIZAR CLAVE DE LICENCIA
// Administrador: acceso automático.
// Técnico: requiere autorización individual.


router.get("/:id/clave", async (req, res) => {
  let pool;
  let idUsuario;
  let id;

  try {
    id = Number(req.params.id);
    idUsuario = req.usuario.id_usuario;

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador de instalación no válido.",
      });
    }

    pool = await connectDB();

    const acceso = await pool.request()
      .input("id_usuario", sql.BigInt, idUsuario)
      .query(`
        SELECT CAST(
          CASE
            WHEN EXISTS (
              SELECT 1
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
                AND r.nombre = N'Administrador'
                AND r.habilitado = 1
            )
            OR EXISTS (
              SELECT 1
              FROM dbo.SIS_USUARIO u
              INNER JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
              INNER JOIN dbo.SIS_USUARIO_ROL ur
                ON ur.id_usuario = u.id_usuario
              INNER JOIN dbo.SIS_ROL r
                ON r.id_rol = ur.id_rol
              INNER JOIN dbo.SIS_USUARIO_PERMISO up
                ON up.id_usuario = u.id_usuario
              INNER JOIN dbo.SIS_PERMISO p
                ON p.id_permiso = up.id_permiso
              WHERE u.id_usuario = @id_usuario
                AND u.estado_usuario = N'Activo'
                AND c.estado_colaborador = N'Activo'
                AND ur.estado_asignacion = N'Activo'
                AND (
                  ur.fecha_finalizacion IS NULL
                  OR ur.fecha_finalizacion > SYSDATETIME()
                )
                AND r.habilitado = 1
                AND up.autorizado = 1
                AND p.codigo = N'INSTALACIONES_SOFTWARE_VER_CLAVES'
                AND p.habilitado = 1
            )
            THEN 1
            ELSE 0
          END AS BIT
        ) AS autorizado;
      `);

    if (!acceso.recordset[0]?.autorizado) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        id,
        req.ip,
        "Denegado",
        "Intento de consulta sin autorización para visualizar claves."
      );

      return res.status(403).json({
        mensaje: "No tienes autorización para visualizar claves de licencia.",
      });
    }

    const instalacion = await pool.request()
      .input("id", sql.BigInt, id)
      .query(`
        SELECT clave_protegida
        FROM dbo.SIS_INSTALACION_SOFTWARE
        WHERE id_instalacion = @id;
      `);

    if (!instalacion.recordset.length) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        id,
        req.ip,
        "No encontrado",
        "No se encontró la instalación solicitada."
      );

      return res.status(404).json({
        mensaje: "No se encontró la instalación.",
      });
    }

    const protegida = instalacion.recordset[0].clave_protegida;

    if (!protegida) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        id,
        req.ip,
        "Sin clave",
        "La instalación no tiene una clave de licencia registrada."
      );

      return res.status(404).json({
        mensaje: "Esta instalación no tiene una clave registrada.",
      });
    }

    let clave;

    try {
      clave = descifrar(protegida);
    } catch (error) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        id,
        req.ip,
        "Error",
        "No fue posible descifrar la clave de licencia."
      );

      throw error;
    }

    await registrarAuditoriaClave(
      pool,
      idUsuario,
      id,
      req.ip,
      "Correcto",
      "Clave de licencia visualizada correctamente."
    );

    return res.json({ clave });

  } catch (error) {
    console.error(
      "Error al visualizar clave de licencia:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible visualizar la clave de licencia.",
    });
  }
});

// CONSULTAR INSTALACIONES
// Nunca devuelve claves cifradas ni descifradas.


router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        id_instalacion AS id,
        id_instalacion,
        id_activo,
        nombre,
        fabricante,
        version,
        arquitectura,
        tipo_licencia,
        CASE
          WHEN clave_protegida IS NOT NULL
            AND LEN(clave_protegida) > 0
          THEN CAST(1 AS BIT)
          ELSE CAST(0 AS BIT)
        END AS clave_registrada,
        fecha_instalacion,
        fecha_vencimiento,
        fecha_retiro,
        estado_instalacion
      FROM dbo.SIS_INSTALACION_SOFTWARE
      ORDER BY id_instalacion DESC;
    `);

    return res.json(result.recordset);
  } catch (error) {
    console.error(
      "Error al consultar instalaciones de software:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar las instalaciones.",
    });
  }
});


// REGISTRAR INSTALACIÓN

router.post("/", async (req, res) => {
  let transaccion;

  try {
    const b = req.body || {};
    const idActivo = Number(b.id_activo);
    const idUsuario = Number(req.usuario.id_usuario);

    const errorValidacion = validarDatosInstalacion(b, idActivo);

    if (errorValidacion) {
      return res.status(400).json({
        mensaje: errorValidacion,
      });
    }

    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
      return res.status(401).json({
        mensaje: "No se pudo identificar al usuario autenticado.",
      });
    }

    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    // Obtener el número de inventario del equipo.
    const activoResult = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .query(`
        SELECT numero_inventario
        FROM dbo.SIS_ACTIVO
        WHERE id_activo = @id_activo;
      `);

    if (activoResult.recordset.length === 0) {
      throw new Error("El activo seleccionado no existe.");
    }

    const numeroInventario =
      activoResult.recordset[0].numero_inventario;

    // Registrar la instalación conservando el cifrado de la clave.
    const result = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .input("nombre", sql.NVarChar(150), b.nombre.trim())
      .input("fabricante", sql.NVarChar(100), b.fabricante?.trim() || null)
      .input("version", sql.NVarChar(50), b.version?.trim() || null)
      .input("arquitectura", sql.NVarChar(20), b.arquitectura?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(50), b.tipo_licencia?.trim() || null)
      .input(
        "clave_protegida",
        sql.NVarChar(500),
        cifrar(b.clave_protegida)
      )
      .input("fecha_instalacion", sql.Date, b.fecha_instalacion)
      .input("fecha_vencimiento", sql.Date, b.fecha_vencimiento || null)
      .input("fecha_retiro", sql.Date, b.fecha_retiro || null)
      .input("estado_instalacion", sql.NVarChar(30), b.estado_instalacion)
      .query(`
        INSERT INTO dbo.SIS_INSTALACION_SOFTWARE (
          id_activo,
          nombre,
          fabricante,
          version,
          arquitectura,
          tipo_licencia,
          clave_protegida,
          fecha_instalacion,
          fecha_vencimiento,
          fecha_retiro,
          estado_instalacion
        )
        OUTPUT INSERTED.id_instalacion
        VALUES (
          @id_activo,
          @nombre,
          @fabricante,
          @version,
          @arquitectura,
          @tipo_licencia,
          @clave_protegida,
          @fecha_instalacion,
          @fecha_vencimiento,
          @fecha_retiro,
          @estado_instalacion
        );
      `);

    const idInstalacion = result.recordset[0].id_instalacion;

    const nombreSoftware = [
      b.nombre.trim(),
      b.fabricante?.trim(),
      b.version?.trim() ? `Versión ${b.version.trim()}` : null,
    ].filter(Boolean).join(" - ");

    // Registrar el evento de instalación en Kardex.
    await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .input("id_tipo_evento", sql.BigInt, 12)
      .input("id_usuario", sql.BigInt, idUsuario)
     
      .input(
        "descripcion",
        sql.NVarChar(1000),
        `Instalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`
      )
      .input("valor_nuevo", sql.NVarChar(500), nombreSoftware)
      .query(`
        INSERT INTO dbo.SIS_EVENTO_ACTIVO (
          id_activo,
          id_tipo_evento,
          id_usuario,
          fecha_evento,
          descripcion,
          valor_nuevo
        )
        VALUES (
          @id_activo,
          @id_tipo_evento,
          @id_usuario,
          SYSDATETIME(),
          @descripcion,
          @valor_nuevo
        );
      `);

    // Si se registra directamente como retirada,
    // también dejar constancia de su desinstalación.
    if (b.estado_instalacion === "Retirada") {
      await new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, idActivo)
        .input("id_tipo_evento", sql.BigInt, 13)
        .input("id_usuario", sql.BigInt, idUsuario)
        .input(
          "descripcion",
          sql.NVarChar(1000),
          `Desinstalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`
        )
        .input("valor_anterior", sql.NVarChar(500), nombreSoftware)
        .query(`
          INSERT INTO dbo.SIS_EVENTO_ACTIVO (
            id_activo,
            id_tipo_evento,
            id_usuario,
            fecha_evento,
            descripcion,
            valor_anterior
          )
          VALUES (
            @id_activo,
            @id_tipo_evento,
            @id_usuario,
            SYSDATETIME(),
            @descripcion,
            @valor_anterior
          );
        `);
    }

    await transaccion.commit();

    return res.status(201).json({
      mensaje: "Instalación registrada y movimiento agregado al Kardex.",
      id_instalacion: idInstalacion,
    });

  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir transacción:", errorRollback.message);
      }
    }

    console.error("Error al registrar instalación:", error.message);

    return res.status(500).json({
      mensaje: error.message.includes("DATA_ENCRYPTION_KEY")
        ? error.message
        : "No fue posible registrar la instalación.",
    });
  }
});

// ACTUALIZAR INSTALACIÓN

router.put("/:id", async (req, res) => {
  let transaccion;

  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const idActivo = Number(b.id_activo);
    const idUsuario = Number(req.usuario.id_usuario);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const errorValidacion = validarDatosInstalacion(b, idActivo);

    if (errorValidacion) {
      return res.status(400).json({
        mensaje: errorValidacion,
      });
    }

    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
      return res.status(401).json({
        mensaje: "No se pudo identificar al usuario autenticado.",
      });
    }

    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    // Consultar la instalación actual antes de actualizarla.
    const anteriorResult = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          id_activo,
          nombre,
          fabricante,
          version,
          fecha_instalacion,
          estado_instalacion
        FROM dbo.SIS_INSTALACION_SOFTWARE
        WHERE id_instalacion = @id;
      `);

    if (anteriorResult.recordset.length === 0) {
      await transaccion.rollback();
      transaccion = null;

      return res.status(404).json({
        mensaje: "No se encontró la instalación.",
      });
    }

    const anterior = anteriorResult.recordset[0];

    // Evitar cambiar silenciosamente el equipo asociado.
    if (Number(anterior.id_activo) !== idActivo) {
      await transaccion.rollback();
      transaccion = null;

      return res.status(400).json({
        mensaje: "No se permite cambiar el equipo de una instalación existente. Registra una nueva instalación para el otro equipo.",
      });
    }

    const cambioAEstadoRetirado =
      anterior.estado_instalacion === "Activa" &&
      b.estado_instalacion === "Retirada";

    const cambioAEstadoActivo =
      anterior.estado_instalacion === "Retirada" &&
      b.estado_instalacion === "Activa";

    const result = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .input("id_activo", sql.BigInt, idActivo)
      .input("nombre", sql.NVarChar(150), b.nombre.trim())
      .input("fabricante", sql.NVarChar(100), b.fabricante?.trim() || null)
      .input("version", sql.NVarChar(50), b.version?.trim() || null)
      .input("arquitectura", sql.NVarChar(20), b.arquitectura?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(50), b.tipo_licencia?.trim() || null)
      .input(
        "clave_protegida",
        sql.NVarChar(500),
        b.clave_protegida ? cifrar(b.clave_protegida) : null
      )
      .input("fecha_instalacion", sql.Date, b.fecha_instalacion)
      .input("fecha_vencimiento", sql.Date, b.fecha_vencimiento || null)
      .input("fecha_retiro", sql.Date, b.fecha_retiro || null)
      .input("estado_instalacion", sql.NVarChar(30), b.estado_instalacion)
      .query(`
        UPDATE dbo.SIS_INSTALACION_SOFTWARE
        SET
          id_activo = @id_activo,
          nombre = @nombre,
          fabricante = @fabricante,
          version = @version,
          arquitectura = @arquitectura,
          tipo_licencia = @tipo_licencia,
          clave_protegida = COALESCE(
            @clave_protegida,
            clave_protegida
          ),
          fecha_instalacion = @fecha_instalacion,
          fecha_vencimiento = @fecha_vencimiento,
          fecha_retiro = @fecha_retiro,
          estado_instalacion = @estado_instalacion
        WHERE id_instalacion = @id;

        SELECT @@ROWCOUNT AS filas;
      `);

    if (!result.recordset[0]?.filas) {
      throw new Error("No se pudo actualizar la instalación.");
    }

    // Registrar movimiento únicamente cuando cambia el estado.
    if (cambioAEstadoRetirado || cambioAEstadoActivo) {
      const activoResult = await new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, idActivo)
        .query(`
          SELECT numero_inventario
          FROM dbo.SIS_ACTIVO
          WHERE id_activo = @id_activo;
        `);

      if (activoResult.recordset.length === 0) {
        throw new Error("No se encontró el equipo asociado.");
      }

      const numeroInventario = activoResult.recordset[0].numero_inventario;

      const nombreSoftware = [
        b.nombre.trim(),
        b.fabricante?.trim(),
        b.version?.trim() ? `Versión ${b.version.trim()}` : null,
      ].filter(Boolean).join(" - ");

      const esDesinstalacion = cambioAEstadoRetirado;
      const idTipoEvento = esDesinstalacion ? 13 : 12;
      const descripcion = esDesinstalacion
        ? `Desinstalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`
        : `Nueva instalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`;

      const solicitudEvento = new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, idActivo)
        .input("id_tipo_evento", sql.BigInt, idTipoEvento)
        .input("id_usuario", sql.BigInt, idUsuario)
        .input("descripcion", sql.NVarChar(1000), descripcion);

              solicitudEvento
        .input(
          "valor_anterior",
          sql.NVarChar(500),
          esDesinstalacion ? nombreSoftware : null
        )
        .input(
          "valor_nuevo",
          sql.NVarChar(500),
          esDesinstalacion ? null : nombreSoftware
        );

      await solicitudEvento.query(`
        INSERT INTO dbo.SIS_EVENTO_ACTIVO (
          id_activo,
          id_tipo_evento,
          id_usuario,
          fecha_evento,
          descripcion,
          valor_anterior,
          valor_nuevo
        )
        VALUES (
          @id_activo,
          @id_tipo_evento,
          @id_usuario,
          SYSDATETIME(),
          @descripcion,
          @valor_anterior,
          @valor_nuevo
        );
      `);
    }

    await transaccion.commit();
    transaccion = null;

    return res.json({
      mensaje: cambioAEstadoRetirado
        ? "Instalación retirada y desinstalación registrada en Kardex."
        : cambioAEstadoActivo
          ? "Instalación reactivada y nuevo movimiento registrado en Kardex."
          : "Instalación actualizada.",
    });

  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir transacción:", errorRollback.message);
      }
    }

    console.error("Error al actualizar instalación:", error.message);

    return res.status(500).json({
      mensaje: error.message.includes("DATA_ENCRYPTION_KEY")
        ? error.message
        : "No fue posible actualizar la instalación.",
    });
  }
});

// ELIMINAR INSTALACIÓN

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const pool = await connectDB();

    const result = await pool
      .request()
      .input("id", sql.BigInt, id)
      .query(`
        DELETE FROM dbo.SIS_INSTALACION_SOFTWARE
        WHERE id_instalacion = @id;

        SELECT @@ROWCOUNT AS filas;
      `);

    if (!result.recordset[0]?.filas) {
      return res.status(404).json({
        mensaje: "No se encontró la instalación.",
      });
    }

    return res.json({
      mensaje: "Instalación eliminada.",
    });
  } catch (error) {
    console.error("Error al eliminar instalación:", error.message);

    return res.status(500).json({
      mensaje:
        "No fue posible eliminar la instalación; comprueba si tiene restricciones relacionadas.",
    });
  }
});

module.exports = router;
