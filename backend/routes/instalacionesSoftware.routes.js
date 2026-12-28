const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const { connectDB, sql } = require("../config/database");


// CIFRADO Y DESCIFRADO DE CLAVES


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

  return Buffer.concat([
    decipher.update(contenido),
    decipher.final(),
  ]).toString("utf8");
}


// MANEJO DE FECHAS

function fechaValida(fecha) {
  if (!fecha || typeof fecha !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const fechaUTC = new Date(`${fecha}T00:00:00Z`);

  return (
    !Number.isNaN(fechaUTC.getTime()) &&
    fechaUTC.toISOString().slice(0, 10) === fecha
  );
}

function fechaSQL(fecha) {
  if (!fecha) return null;

  if (fecha instanceof Date) {
    return fecha.toISOString().slice(0, 10);
  }

  return String(fecha).slice(0, 10);
}


// VALIDACIONES

function validarTextoOpcional(valor, nombre, longitudMaxima) {
  if (valor === undefined || valor === null || valor === "") {
    return null;
  }

  if (typeof valor !== "string") {
    return `El campo ${nombre} debe ser texto.`;
  }

  if (valor.trim().length > longitudMaxima) {
    return `El campo ${nombre} no puede superar ${longitudMaxima} caracteres.`;
  }

  return null;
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

  if (b.nombre.trim().length > 300) {
    return "El nombre del software no puede superar 300 caracteres.";
  }

  const camposTexto = [
    ["fabricante", "fabricante", 200],
    ["version", "versión", 100],
    ["arquitectura", "arquitectura", 40],
    ["tipo_licencia", "tipo de licencia", 100],
    ["clave_protegida", "clave de licencia", 500],
  ];

  for (const [campo, nombre, longitud] of camposTexto) {
    const error = validarTextoOpcional(
      b[campo],
      nombre,
      longitud
    );

    if (error) return error;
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

// REGISTRAR MOVIMIENTO DE LICENCIA


async function registrarMovimientoLicencia(transaccion, datos) {
  await new sql.Request(transaccion)
    .input("id_licencia", sql.BigInt, datos.id_licencia)
    .input("id_instalacion", sql.BigInt, datos.id_instalacion)
    .input("id_usuario", sql.BigInt, datos.id_usuario)
    .input("tipo_movimiento", sql.NVarChar(50), datos.tipo_movimiento)
    .input("estado_anterior", sql.NVarChar(20), datos.estado_anterior)
    .input("estado_nuevo", sql.NVarChar(20), datos.estado_nuevo)
    .input("observaciones", sql.NVarChar(1000), datos.observaciones)
    .query(`
      INSERT INTO dbo.SIS_MOVIMIENTO_LICENCIA (
        id_licencia,
        id_instalacion,
        id_usuario,
        tipo_movimiento,
        fecha_hora,
        estado_anterior,
        estado_nuevo,
        observaciones
      )
      VALUES (
        @id_licencia,
        @id_instalacion,
        @id_usuario,
        @tipo_movimiento,
        SYSDATETIME(),
        @estado_anterior,
        @estado_nuevo,
        @observaciones
      );
    `);
}


// REGISTRAR EVENTO EN KARDEX


async function registrarEventoKardex(transaccion, datos) {
  await new sql.Request(transaccion)
    .input("id_activo", sql.BigInt, datos.id_activo)
    .input("id_tipo_evento", sql.BigInt, datos.id_tipo_evento)
    .input("id_usuario", sql.BigInt, datos.id_usuario)
    .input("descripcion", sql.NVarChar(1000), datos.descripcion)
    .input("valor_anterior", sql.NVarChar(500), datos.valor_anterior || null)
    .input("valor_nuevo", sql.NVarChar(500), datos.valor_nuevo || null)
    .query(`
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


// CONSULTAR CLAVE DE UNA INSTALACIÓN
// Administrador: acceso automático.
// Técnico: requiere autorización individual.


router.get("/:id/clave", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const idUsuario = Number(req.usuario?.id_usuario);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !Number.isSafeInteger(idUsuario) ||
      idUsuario <= 0
    ) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const pool = await connectDB();

    const usuarioActivo = await pool.request()
      .input("id_usuario", sql.BigInt, idUsuario)
      .query(`
        SELECT CAST(
          CASE
            WHEN EXISTS (
              SELECT 1
              FROM dbo.SIS_USUARIO u
              INNER JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
              WHERE u.id_usuario = @id_usuario
                AND u.estado_usuario = N'Activo'
                AND c.estado_colaborador = N'Activo'
            )
            THEN 1
            ELSE 0
          END AS BIT
        ) AS activo;
      `);

    if (!usuarioActivo.recordset[0]?.activo) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        id,
        req.ip,
        "Denegado",
        "Intento de consulta de clave con usuario o colaborador inactivo."
      );

      return res.status(403).json({
        mensaje: "El usuario o colaborador no está activo.",
      });
    }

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
        SELECT
          I.id_instalacion,
          I.id_licencia,
          COALESCE(
            L.clave_protegida,
            I.clave_protegida
          ) AS clave_protegida
        FROM dbo.SIS_INSTALACION_SOFTWARE AS I
        LEFT JOIN dbo.SIS_LICENCIA_SOFTWARE AS L
          ON L.id_licencia = I.id_licencia
        WHERE I.id_instalacion = @id;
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
    console.error("Error al visualizar clave:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible visualizar la clave de licencia.",
    });
  }
});


// CONSULTAR INSTALACIONES
// No devuelve claves cifradas ni descifradas.


router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        I.id_instalacion AS id,
        I.id_instalacion,
        I.id_activo,
        I.nombre,
        I.fabricante,
        I.version,
        I.arquitectura,
        I.tipo_licencia,
        I.id_licencia,
        L.nombre_software AS nombre_licencia,
        L.estado_licencia,
        CASE
          WHEN COALESCE(
            L.clave_protegida,
            I.clave_protegida
          ) IS NOT NULL
          AND LEN(COALESCE(
            L.clave_protegida,
            I.clave_protegida
          )) > 0
          THEN CAST(1 AS BIT)
          ELSE CAST(0 AS BIT)
        END AS clave_registrada,
        I.fecha_instalacion,
        I.fecha_vencimiento,
        I.fecha_retiro,
        I.estado_instalacion
      FROM dbo.SIS_INSTALACION_SOFTWARE AS I
      LEFT JOIN dbo.SIS_LICENCIA_SOFTWARE AS L
        ON L.id_licencia = I.id_licencia
      ORDER BY I.id_instalacion DESC;
    `);

    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar instalaciones:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las instalaciones.",
    });
  }
});


// REGISTRAR INSTALACIÓN
// Puede vincular una licencia del inventario.


router.post("/", async (req, res) => {
  let transaccion;

  try {
    const b = req.body || {};
    const idActivo = Number(b.id_activo);
    const idUsuario = Number(req.usuario?.id_usuario);

    const errorValidacion = validarDatosInstalacion(b, idActivo);

    if (errorValidacion) {
      return res.status(400).json({
        mensaje: errorValidacion,
      });
    }

    if (b.estado_instalacion !== "Activa" || b.fecha_retiro) {
      return res.status(400).json({
        mensaje: "Una instalación nueva debe registrarse como Activa y sin fecha de retiro. Para retirarla, utiliza la opción de actualización.",
      });
    }

    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
      return res.status(401).json({
        mensaje: "No se pudo identificar al usuario autenticado.",
      });
    }

    const idLicencia =
      b.id_licencia === undefined ||
      b.id_licencia === null ||
      b.id_licencia === ""
        ? null
        : Number(b.id_licencia);

    if (
      idLicencia !== null &&
      (!Number.isSafeInteger(idLicencia) || idLicencia <= 0)
    ) {
      return res.status(400).json({
        mensaje: "La licencia seleccionada no es válida.",
      });
    }

    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    const activoResult = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .query(`
        SELECT numero_inventario
        FROM dbo.SIS_ACTIVO
        WHERE id_activo = @id_activo;
      `);

    if (!activoResult.recordset.length) {
      throw new Error("ACTIVO_NO_ENCONTRADO");
    }

    const numeroInventario =
      activoResult.recordset[0].numero_inventario;

    let nombre = b.nombre.trim();
    let fabricante = b.fabricante?.trim() || null;
    let version = b.version?.trim() || null;
    let tipoLicencia = b.tipo_licencia?.trim() || null;
    let fechaVencimiento = b.fecha_vencimiento || null;
    let claveProtegida = cifrar(b.clave_protegida);

    if (idLicencia !== null) {
      const licenciaResult = await new sql.Request(transaccion)
        .input("id_licencia", sql.BigInt, idLicencia)
        .query(`
          SELECT
            id_licencia,
            nombre_software,
            fabricante,
            version,
            tipo_licencia,
            fecha_vencimiento,
            estado_licencia,
            CASE
              WHEN fecha_vencimiento IS NOT NULL
                AND fecha_vencimiento < CONVERT(date, SYSDATETIME())
              THEN 1
              ELSE 0
            END AS vencida_hoy
          FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, ROWLOCK)
          WHERE id_licencia = @id_licencia;
        `);

      if (!licenciaResult.recordset.length) {
        throw new Error("LICENCIA_NO_ENCONTRADA");
      }

      const licencia = licenciaResult.recordset[0];

      if (licencia.estado_licencia !== "Disponible") {
        throw new Error("LICENCIA_NO_DISPONIBLE");
      }

      if (licencia.vencida_hoy) {
        throw new Error("LICENCIA_VENCIDA");
      }

      nombre = licencia.nombre_software;
      fabricante = licencia.fabricante;
      version = licencia.version;
      tipoLicencia = licencia.tipo_licencia;
      fechaVencimiento = fechaSQL(licencia.fecha_vencimiento);

      // La clave vinculada permanece exclusivamente
      // en SIS_LICENCIA_SOFTWARE.
      claveProtegida = null;
    }

    const result = await new sql.Request(transaccion)
      .input("id_activo", sql.BigInt, idActivo)
      .input("id_licencia", sql.BigInt, idLicencia)
      .input("nombre", sql.NVarChar(300), nombre)
      .input("fabricante", sql.NVarChar(200), fabricante)
      .input("version", sql.NVarChar(100), version)
      .input("arquitectura", sql.NVarChar(40), b.arquitectura?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(100), tipoLicencia)
      .input("clave_protegida", sql.NVarChar(1000), claveProtegida)
      .input("fecha_instalacion", sql.Date, b.fecha_instalacion)
      .input("fecha_vencimiento", sql.Date, fechaVencimiento)
      .input("fecha_retiro", sql.Date, b.fecha_retiro || null)
      .input("estado_instalacion", sql.NVarChar(60), b.estado_instalacion)
      .query(`
        INSERT INTO dbo.SIS_INSTALACION_SOFTWARE (
          id_activo,
          id_licencia,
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
          @id_licencia,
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
      nombre,
      fabricante,
      version ? `Versión ${version}` : null,
    ].filter(Boolean).join(" - ");

    if (idLicencia !== null) {
      const asignacion = await new sql.Request(transaccion)
        .input("id_licencia", sql.BigInt, idLicencia)
        .query(`
          UPDATE dbo.SIS_LICENCIA_SOFTWARE
          SET estado_licencia = N'Asignada'
          WHERE id_licencia = @id_licencia
            AND estado_licencia = N'Disponible'
            AND (
              fecha_vencimiento IS NULL
              OR fecha_vencimiento >= CONVERT(date, SYSDATETIME())
            );

          SELECT @@ROWCOUNT AS filas;
        `);

      if (!asignacion.recordset[0]?.filas) {
        throw new Error("LICENCIA_NO_DISPONIBLE");
      }

      await registrarMovimientoLicencia(transaccion, {
        id_licencia: idLicencia,
        id_instalacion: idInstalacion,
        id_usuario: idUsuario,
        tipo_movimiento: "Asignación",
        estado_anterior: "Disponible",
        estado_nuevo: "Asignada",
        observaciones: `Licencia asignada a la instalación del equipo ${numeroInventario}.`,
      });

      if (b.estado_instalacion === "Retirada") {
        const liberacion = await new sql.Request(transaccion)
          .input("id_licencia", sql.BigInt, idLicencia)
          .query(`
            UPDATE dbo.SIS_LICENCIA_SOFTWARE
            SET estado_licencia =
              CASE
                WHEN fecha_vencimiento IS NOT NULL
                  AND fecha_vencimiento < CONVERT(date, SYSDATETIME())
                THEN N'Vencida'
                ELSE N'Disponible'
              END
            WHERE id_licencia = @id_licencia
              AND estado_licencia = N'Asignada';

            SELECT
              @@ROWCOUNT AS filas,
              (
                SELECT estado_licencia
                FROM dbo.SIS_LICENCIA_SOFTWARE
                WHERE id_licencia = @id_licencia
              ) AS estado_nuevo;
          `);

        if (!liberacion.recordset[0]?.filas) {
          throw new Error("ESTADO_LICENCIA_INCONSISTENTE");
        }

        await registrarMovimientoLicencia(transaccion, {
          id_licencia: idLicencia,
          id_instalacion: idInstalacion,
          id_usuario: idUsuario,
          tipo_movimiento: "Liberación",
          estado_anterior: "Asignada",
          estado_nuevo: liberacion.recordset[0].estado_nuevo,
          observaciones: "Licencia liberada porque la instalación se registró como retirada.",
        });
      }
    }

    await registrarEventoKardex(transaccion, {
      id_activo: idActivo,
      id_tipo_evento: 12,
      id_usuario: idUsuario,
      descripcion: `Instalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`,
      valor_nuevo: nombreSoftware,
    });

    if (b.estado_instalacion === "Retirada") {
      await registrarEventoKardex(transaccion, {
        id_activo: idActivo,
        id_tipo_evento: 13,
        id_usuario: idUsuario,
        descripcion: `Desinstalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`,
        valor_anterior: nombreSoftware,
      });
    }

    await transaccion.commit();
    transaccion = null;

    return res.status(201).json({
      mensaje: "Instalación registrada correctamente.",
      id_instalacion: idInstalacion,
      id_licencia: idLicencia,
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir registro:", errorRollback.message);
      }
    }

    const errores = {
      ACTIVO_NO_ENCONTRADO: [404, "El activo seleccionado no existe."],
      LICENCIA_NO_ENCONTRADA: [404, "No se encontró la licencia seleccionada."],
      LICENCIA_NO_DISPONIBLE: [409, "La licencia ya no está disponible para asignación."],
      LICENCIA_VENCIDA: [409, "No se puede instalar con una licencia vencida."],
      ESTADO_LICENCIA_INCONSISTENTE: [409, "El estado de la licencia no coincide con el de la instalación."],
    };

    if (errores[error.message]) {
      const [codigo, mensaje] = errores[error.message];
      return res.status(codigo).json({ mensaje });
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
// Controla asignación, liberación y reactivación.


router.put("/:id", async (req, res) => {
  let transaccion;

  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const idActivo = Number(b.id_activo);
    const idUsuario = Number(req.usuario?.id_usuario);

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

    if (
      b.id_licencia !== undefined &&
      b.id_licencia !== null &&
      b.id_licencia !== "" &&
      (!Number.isSafeInteger(Number(b.id_licencia)) || Number(b.id_licencia) <= 0)
    ) {
      return res.status(400).json({
        mensaje: "La licencia indicada no es válida.",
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

    const anteriorResult = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          id_activo,
          id_licencia,
          nombre,
          fabricante,
          version,
          tipo_licencia,
          arquitectura,
          fecha_instalacion,
          fecha_vencimiento,
          fecha_retiro,
          estado_instalacion
        FROM dbo.SIS_INSTALACION_SOFTWARE WITH (UPDLOCK, ROWLOCK)
        WHERE id_instalacion = @id;
      `);

    if (!anteriorResult.recordset.length) {
      throw new Error("INSTALACION_NO_ENCONTRADA");
    }

    const anterior = anteriorResult.recordset[0];

    if (Number(anterior.id_activo) !== idActivo) {
      throw new Error("NO_CAMBIAR_ACTIVO");
    }

    if (
      b.id_licencia !== undefined &&
      b.id_licencia !== null &&
      b.id_licencia !== "" &&
      Number(b.id_licencia) !== Number(anterior.id_licencia)
    ) {
      throw new Error("NO_CAMBIAR_LICENCIA");
    }

    const fechaInstalacionOriginal = fechaSQL(
      anterior.fecha_instalacion
    );

    const cambioAEstadoRetirado =
      anterior.estado_instalacion === "Activa" &&
      b.estado_instalacion === "Retirada";

    const cambioAEstadoActivo =
      anterior.estado_instalacion === "Retirada" &&
      b.estado_instalacion === "Activa";

    const idLicencia = anterior.id_licencia
      ? Number(anterior.id_licencia)
      : null;

    let licencia = null;
    let estadoNuevoLicencia = null;

    if (idLicencia !== null) {
      const licenciaResult = await new sql.Request(transaccion)
        .input("id_licencia", sql.BigInt, idLicencia)
        .query(`
          SELECT
            id_licencia,
            nombre_software,
            fabricante,
            version,
            tipo_licencia,
            estado_licencia,
            fecha_vencimiento,
            CASE
              WHEN fecha_vencimiento IS NOT NULL
                AND fecha_vencimiento < CONVERT(date, SYSDATETIME())
              THEN 1
              ELSE 0
            END AS vencida_hoy
          FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, ROWLOCK)
          WHERE id_licencia = @id_licencia;
        `);

      if (!licenciaResult.recordset.length) {
        throw new Error("LICENCIA_NO_ENCONTRADA");
      }

      licencia = licenciaResult.recordset[0];

      if (!cambioAEstadoRetirado && !cambioAEstadoActivo) {
        const estadoEsperado = anterior.estado_instalacion === "Activa"
          ? "Asignada"
          : (licencia.vencida_hoy ? "Vencida" : "Disponible");

        if (licencia.estado_licencia !== estadoEsperado) {
          throw new Error("ESTADO_LICENCIA_INCONSISTENTE");
        }
      }
    }

    // RETIRAR: liberar la licencia según su vencimiento.

    if (cambioAEstadoRetirado && licencia) {
      if (licencia.estado_licencia !== "Asignada") {
        throw new Error("ESTADO_LICENCIA_INCONSISTENTE");
      }

      estadoNuevoLicencia = licencia.vencida_hoy
        ? "Vencida"
        : "Disponible";

      const liberacion = await new sql.Request(transaccion)
        .input("id_licencia", sql.BigInt, idLicencia)
        .query(`
          UPDATE dbo.SIS_LICENCIA_SOFTWARE
          SET estado_licencia =
            CASE
              WHEN fecha_vencimiento IS NOT NULL
                AND fecha_vencimiento < CONVERT(date, SYSDATETIME())
              THEN N'Vencida'
              ELSE N'Disponible'
            END
          WHERE id_licencia = @id_licencia
            AND estado_licencia = N'Asignada';

          SELECT @@ROWCOUNT AS filas;
        `);

      if (!liberacion.recordset[0]?.filas) {
        throw new Error("ESTADO_LICENCIA_INCONSISTENTE");
      }
    }

    // REACTIVAR: comprobar disponibilidad y vencimiento.

    if (cambioAEstadoActivo && licencia) {
      if (licencia.estado_licencia !== "Disponible") {
        throw new Error(
          licencia.estado_licencia === "Vencida"
            ? "LICENCIA_VENCIDA"
            : "LICENCIA_NO_DISPONIBLE"
        );
      }

      if (licencia.vencida_hoy) {
        throw new Error("LICENCIA_VENCIDA");
      }

      const asignacion = await new sql.Request(transaccion)
        .input("id_licencia", sql.BigInt, idLicencia)
        .query(`
          UPDATE dbo.SIS_LICENCIA_SOFTWARE
          SET estado_licencia = N'Asignada'
          WHERE id_licencia = @id_licencia
            AND estado_licencia = N'Disponible'
            AND (
              fecha_vencimiento IS NULL
              OR fecha_vencimiento >= CONVERT(date, SYSDATETIME())
            );

          SELECT @@ROWCOUNT AS filas;
        `);

      if (!asignacion.recordset[0]?.filas) {
        throw new Error("LICENCIA_NO_DISPONIBLE");
      }

      estadoNuevoLicencia = "Asignada";
    }

    // DATOS OFICIALES DE LA INSTALACIÓN

    const nombreActualizado = idLicencia
      ? licencia.nombre_software
      : b.nombre.trim();

    const fabricanteActualizado = idLicencia
      ? licencia.fabricante
      : b.fabricante?.trim() || null;

    const versionActualizada = idLicencia
      ? licencia.version
      : b.version?.trim() || null;

    const tipoLicenciaActualizado = idLicencia
      ? licencia.tipo_licencia
      : b.tipo_licencia?.trim() || null;

    const fechaVencimientoActualizada = idLicencia
      ? fechaSQL(licencia.fecha_vencimiento)
      : b.fecha_vencimiento || null;

    const claveProtegida =
      !idLicencia && b.clave_protegida
        ? cifrar(b.clave_protegida)
        : null;

    const result = await new sql.Request(transaccion)
      .input("id", sql.BigInt, id)
      .input("nombre", sql.NVarChar(300), nombreActualizado)
      .input("fabricante", sql.NVarChar(200), fabricanteActualizado)
      .input("version", sql.NVarChar(100), versionActualizada)
      .input("arquitectura", sql.NVarChar(40), b.arquitectura?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(100), tipoLicenciaActualizado)
      .input("clave_protegida", sql.NVarChar(1000), claveProtegida)
      .input("fecha_instalacion", sql.Date, fechaInstalacionOriginal)
      .input("fecha_vencimiento", sql.Date, fechaVencimientoActualizada)
      .input("fecha_retiro", sql.Date, b.fecha_retiro || null)
      .input("estado_instalacion", sql.NVarChar(60), b.estado_instalacion)
      .query(`
        UPDATE dbo.SIS_INSTALACION_SOFTWARE
        SET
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
      throw new Error("ACTUALIZACION_FALLIDA");
    }

    // MOVIMIENTOS DE LICENCIA

    if (cambioAEstadoRetirado && idLicencia) {
      await registrarMovimientoLicencia(transaccion, {
        id_licencia: idLicencia,
        id_instalacion: id,
        id_usuario: idUsuario,
        tipo_movimiento: "Liberación",
        estado_anterior: "Asignada",
        estado_nuevo: estadoNuevoLicencia,
        observaciones:
          estadoNuevoLicencia === "Vencida"
            ? "Licencia liberada al retirar la instalación; su vigencia ya había terminado."
            : "Licencia liberada al retirar la instalación.",
      });
    }

    if (cambioAEstadoActivo && idLicencia) {
      await registrarMovimientoLicencia(transaccion, {
        id_licencia: idLicencia,
        id_instalacion: id,
        id_usuario: idUsuario,
        tipo_movimiento: "Asignación",
        estado_anterior: "Disponible",
        estado_nuevo: "Asignada",
        observaciones: "Licencia reasignada al reactivar la instalación.",
      });
    }

    // KARDEX

    if (cambioAEstadoRetirado || cambioAEstadoActivo) {
      const activoResult = await new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, idActivo)
        .query(`
          SELECT numero_inventario
          FROM dbo.SIS_ACTIVO
          WHERE id_activo = @id_activo;
        `);

      if (!activoResult.recordset.length) {
        throw new Error("ACTIVO_NO_ENCONTRADO");
      }

      const numeroInventario =
        activoResult.recordset[0].numero_inventario;

      const nombreSoftware = [
        nombreActualizado,
        fabricanteActualizado,
        versionActualizada
          ? `Versión ${versionActualizada}`
          : null,
      ].filter(Boolean).join(" - ");

      const esRetiro = cambioAEstadoRetirado;

      await registrarEventoKardex(transaccion, {
        id_activo: idActivo,
        id_tipo_evento: esRetiro ? 13 : 12,
        id_usuario: idUsuario,
        descripcion: esRetiro
          ? `Desinstalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`
          : `Nueva instalación de software: ${nombreSoftware}. Equipo: ${numeroInventario}.`,
        valor_anterior: esRetiro ? nombreSoftware : null,
        valor_nuevo: esRetiro ? null : nombreSoftware,
      });
    }

    await transaccion.commit();
    transaccion = null;

    return res.json({
      mensaje: cambioAEstadoRetirado
        ? "Instalación retirada y licencia liberada correctamente."
        : cambioAEstadoActivo
          ? "Instalación reactivada y licencia asignada correctamente."
          : "Instalación actualizada correctamente.",
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir actualización:",
          errorRollback.message
        );
      }
    }

    const errores = {
      INSTALACION_NO_ENCONTRADA: [404, "No se encontró la instalación."],
      NO_CAMBIAR_ACTIVO: [400, "No se permite cambiar el equipo de una instalación existente."],
      NO_CAMBIAR_LICENCIA: [400, "No se permite sustituir la licencia de una instalación existente."],
      LICENCIA_NO_ENCONTRADA: [404, "No se encontró la licencia vinculada."],
      LICENCIA_NO_DISPONIBLE: [409, "La licencia no está disponible para asignación."],
      LICENCIA_VENCIDA: [409, "No se puede reactivar una instalación con una licencia vencida."],
      ESTADO_LICENCIA_INCONSISTENTE: [409, "El estado de la licencia no coincide con el de la instalación."],
      ACTIVO_NO_ENCONTRADO: [404, "No se encontró el equipo asociado."],
      ACTUALIZACION_FALLIDA: [409, "No se pudo actualizar la instalación."],
    };

    if (errores[error.message]) {
      const [codigo, mensaje] = errores[error.message];
      return res.status(codigo).json({ mensaje });
    }

    console.error("Error al actualizar instalación:", error.message);

    return res.status(500).json({
      mensaje: error.message.includes("DATA_ENCRYPTION_KEY")
        ? error.message
        : "No fue posible actualizar la instalación.",
    });
  }
});


// BLOQUEAR ELIMINACIÓN FÍSICA
// Las instalaciones se conservan como historial.


router.delete("/:id", async (_req, res) => {
  return res.status(405).json({
    mensaje:
      "No se permite eliminar físicamente una instalación. Utiliza la opción Retirar para conservar su historial.",
  });
});

module.exports = router;
