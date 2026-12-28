
const express = require("express");
const crypto = require("crypto");
const router = express.Router();

const { connectDB, sql } = require("../config/database");

// CIFRADO AES-256-GCM

function claveCifrado() {
  const valor = process.env.DATA_ENCRYPTION_KEY || "";

  if (!/^[a-fA-F0-9]{64}$/.test(valor)) {
    throw new Error(
      "DATA_ENCRYPTION_KEY debe contener 64 caracteres hexadecimales."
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
    throw new Error("No existe una clave de licencia registrada.");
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

// VALIDACIONES

function fechaValida(valor) {
  if (
    typeof valor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    return false;
  }

  const fecha = new Date(`${valor}T00:00:00.000Z`);

  return (
    !Number.isNaN(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) === valor
  );
}

function validarTexto(valor, maximo, obligatorio = false) {
  if (typeof valor !== "string") {
    return !obligatorio && (valor === null || valor === undefined);
  }

  const texto = valor.trim();

  return (
    texto.length <= maximo &&
    (!obligatorio || texto.length > 0)
  );
}

function validarId(valor) {
  return (
    /^\d+$/.test(String(valor || "")) &&
    Number.isSafeInteger(Number(valor)) &&
    Number(valor) > 0
  );
}

function fechaSql(valor) {
  return valor
    ? new Date(`${valor}T00:00:00.000Z`)
    : null;
}

function obtenerUsuarioId(req) {
  const id = req.usuario?.id_usuario;

  return validarId(id) ? id : null;
}

// REGISTRAR MOVIMIENTO DE LICENCIA

async function registrarMovimiento(transaccion, datos) {
  await transaccion.request()
    .input("id_licencia", sql.BigInt, datos.id_licencia)
    .input("id_instalacion", sql.BigInt, null)
    .input("id_usuario", sql.BigInt, datos.id_usuario)
    .input("tipo_movimiento", sql.NVarChar(50), datos.tipo_movimiento)
    .input("estado_anterior", sql.NVarChar(20), datos.estado_anterior)
    .input("estado_nuevo", sql.NVarChar(20), datos.estado_nuevo)
    .input(
      "observaciones",
      sql.NVarChar(1000),
      datos.observaciones || null
    )
    .query(`
      INSERT INTO dbo.SIS_MOVIMIENTO_LICENCIA
      (
        id_licencia,
        id_instalacion,
        id_usuario,
        tipo_movimiento,
        fecha_hora,
        estado_anterior,
        estado_nuevo,
        observaciones
      )
      VALUES
      (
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

// AUDITORÍA DE VISUALIZACIÓN DE CLAVES

async function registrarAuditoriaClave(
  pool,
  req,
  idLicencia,
  resultado
) {
  const idUsuario = obtenerUsuarioId(req);

  if (!idUsuario) {
    throw new Error("No se pudo identificar al usuario para la auditoría.");
  }

  await pool.request()
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("id", sql.BigInt, idLicencia)
    .input("ip", sql.VarChar(45), req.ip || null)
    .input("resultado", sql.NVarChar(30), resultado)
    .query(`
      INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD
      (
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
      VALUES
      (
        @id_usuario,
        SYSDATETIME(),
        N'Software y licencias',
        N'Visualizar clave',
        N'SIS_LICENCIA_SOFTWARE',
        @id,
        N'Solicitud de visualización de clave de licencia.',
        @resultado,
        @ip
      );
    `);
}

// CONSULTAR LICENCIAS
// GET /api/software

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        id_licencia,
        nombre_software,
        fabricante,
        version,
        tipo_licencia,
        id_proveedor,
        numero_factura,
        fecha_compra,
        fecha_vencimiento,
        estado_licencia,
        fecha_registro,
        observaciones,
        CASE
          WHEN clave_protegida IS NOT NULL
            AND LEN(clave_protegida) > 0
          THEN CAST(1 AS BIT)
          ELSE CAST(0 AS BIT)
        END AS clave_registrada
      FROM dbo.SIS_LICENCIA_SOFTWARE
      ORDER BY fecha_registro DESC, id_licencia DESC;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar licencias:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las licencias.",
    });
  }
});

// REGISTRAR LICENCIA
// POST /api/software

router.post("/", async (req, res) => {
  const datos = req.body || {};
  const idUsuario = obtenerUsuarioId(req);

  if (!idUsuario) {
    return res.status(401).json({
      mensaje: "No se pudo identificar al usuario autenticado.",
    });
  }

  const nombre = typeof datos.nombre_software === "string"
    ? datos.nombre_software.trim()
    : "";

  const fabricante = typeof datos.fabricante === "string"
    ? datos.fabricante.trim()
    : "";

  const version = typeof datos.version === "string"
    ? datos.version.trim()
    : "";

  const tipo = typeof datos.tipo_licencia === "string"
    ? datos.tipo_licencia.trim()
    : "";

  const clave = typeof datos.clave_protegida === "string"
    ? datos.clave_protegida.trim()
    : "";

  const factura = typeof datos.numero_factura === "string"
    ? datos.numero_factura.trim()
    : "";

  const observaciones = typeof datos.observaciones === "string"
    ? datos.observaciones.trim()
    : "";

  if (
    !validarTexto(nombre, 300, true) ||
    !validarTexto(fabricante, 200) ||
    !validarTexto(version, 100) ||
    !validarTexto(tipo, 100) ||
    !validarTexto(clave, 10000, true) ||
    !validarTexto(factura, 100, true) ||
    !validarTexto(observaciones, 1000)
  ) {
    return res.status(400).json({
      mensaje: "Revisa los campos obligatorios o la longitud de los datos.",
    });
  }

  if (!validarId(datos.id_proveedor)) {
    return res.status(400).json({
      mensaje: "Selecciona un proveedor válido.",
    });
  }

  if (!fechaValida(datos.fecha_compra)) {
    return res.status(400).json({
      mensaje: "La fecha de compra no es válida.",
    });
  }

  if (
    datos.fecha_vencimiento &&
    !fechaValida(datos.fecha_vencimiento)
  ) {
    return res.status(400).json({
      mensaje: "La fecha de vencimiento no es válida.",
    });
  }

  if (
    datos.fecha_vencimiento &&
    datos.fecha_vencimiento < datos.fecha_compra
  ) {
    return res.status(400).json({
      mensaje: "La fecha de vencimiento no puede ser anterior a la compra.",
    });
  }

  let transaccion;

  try {
    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const proveedor = await transaccion.request()
      .input("id_proveedor", sql.BigInt, datos.id_proveedor)
      .query(`
        SELECT id_proveedor
        FROM dbo.SIS_PROVEEDOR
        WHERE id_proveedor = @id_proveedor;
      `);

    if (!proveedor.recordset.length) {
      await transaccion.rollback();

      return res.status(400).json({
        mensaje: "El proveedor seleccionado no existe.",
      });
    }

    const claveCifrada = cifrar(clave);

    const resultado = await transaccion.request()
      .input("nombre", sql.NVarChar(300), nombre)
      .input("fabricante", sql.NVarChar(200), fabricante || null)
      .input("version", sql.NVarChar(100), version || null)
      .input("tipo", sql.NVarChar(100), tipo || null)
      .input("clave", sql.NVarChar(sql.MAX), claveCifrada)
      .input("proveedor", sql.BigInt, datos.id_proveedor)
      .input("factura", sql.NVarChar(100), factura)
      .input("compra", sql.Date, fechaSql(datos.fecha_compra))
      .input(
        "vencimiento",
        sql.Date,
        fechaSql(datos.fecha_vencimiento)
      )
      .input(
        "observaciones",
        sql.NVarChar(1000),
        observaciones || null
      )
      .query(`
        INSERT INTO dbo.SIS_LICENCIA_SOFTWARE
        (
          nombre_software,
          fabricante,
          version,
          tipo_licencia,
          clave_protegida,
          id_proveedor,
          numero_factura,
          fecha_compra,
          fecha_vencimiento,
          estado_licencia,
          fecha_registro,
          observaciones
        )
        OUTPUT INSERTED.id_licencia
        VALUES
        (
          @nombre,
          @fabricante,
          @version,
          @tipo,
          @clave,
          @proveedor,
          @factura,
          @compra,
          @vencimiento,
          N'Disponible',
          SYSDATETIME(),
          @observaciones
        );
      `);

    const idLicencia = resultado.recordset[0].id_licencia;

    await registrarMovimiento(transaccion, {
      id_licencia: idLicencia,
      id_usuario: idUsuario,
      tipo_movimiento: "Alta",
      estado_anterior: null,
      estado_nuevo: "Disponible",
      observaciones: `Registro inicial de licencia ${nombre}. Factura: ${factura}.`,
    });

    await transaccion.commit();

    return res.status(201).json({
      mensaje: "Licencia registrada correctamente.",
      id_licencia: idLicencia,
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch {}
    }

    console.error("Error al registrar licencia:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible registrar la licencia.",
    });
  }
});

// CONSULTAR HISTORIAL
// GET /api/software/:id/movimientos

router.get("/:id/movimientos", async (req, res) => {
  if (!validarId(req.params.id)) {
    return res.status(400).json({
      mensaje: "El identificador de licencia no es válido.",
    });
  }

  try {
    const pool = await connectDB();

    const resultado = await pool.request()
      .input("id", sql.BigInt, req.params.id)
      .query(`
        SELECT
          id_licencia,
          id_instalacion,
          id_usuario,
          tipo_movimiento,
          fecha_hora,
          estado_anterior,
          estado_nuevo,
          observaciones
        FROM dbo.SIS_MOVIMIENTO_LICENCIA
        WHERE id_licencia = @id
        ORDER BY fecha_hora DESC;
      `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error(
      "Error al consultar movimientos de licencia:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar el historial de la licencia.",
    });
  }
});

// VISUALIZAR CLAVE
// GET /api/software/:id/clave

router.get("/:id/clave", async (req, res) => {
  if (!validarId(req.params.id)) {
    return res.status(400).json({
      mensaje: "El identificador de licencia no es válido.",
    });
  }

  const idUsuario = obtenerUsuarioId(req);

  if (!idUsuario) {
    return res.status(401).json({
      mensaje: "No se pudo identificar al usuario autenticado.",
    });
  }

  try {
    const pool = await connectDB();

    const autorizacion = await pool.request()
      .input("id_usuario", sql.BigInt, idUsuario)
      .query(`
        SELECT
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
                AND r.habilitado = 1
                AND r.nombre = N'Administrador'
            )
            THEN 1 ELSE 0
          END AS es_administrador,

          CASE
            WHEN EXISTS (
              SELECT 1
              FROM dbo.SIS_USUARIO u
              INNER JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
              INNER JOIN dbo.SIS_USUARIO_PERMISO up
                ON up.id_usuario = u.id_usuario
              INNER JOIN dbo.SIS_PERMISO p
                ON p.id_permiso = up.id_permiso
              WHERE u.id_usuario = @id_usuario
                AND u.estado_usuario = N'Activo'
                AND c.estado_colaborador = N'Activo'
                AND up.autorizado = 1
                AND p.habilitado = 1
                AND p.codigo = N'INSTALACIONES_SOFTWARE_VER_CLAVES'
            )
            THEN 1 ELSE 0
          END AS permiso_claves,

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
            THEN 1 ELSE 0
          END AS usuario_activo;
      `);

    const fila = autorizacion.recordset[0] || {};

    if (!fila.usuario_activo) {
      return res.status(403).json({
        mensaje: "El usuario o su colaborador no se encuentran activos.",
      });
    }

    if (!fila.es_administrador && !fila.permiso_claves) {
      await registrarAuditoriaClave(
        pool,
        req,
        req.params.id,
        "Rechazado"
      );

      return res.status(403).json({
        mensaje: "No tienes permiso para visualizar claves de licencia.",
      });
    }

    const resultado = await pool.request()
      .input("id", sql.BigInt, req.params.id)
      .query(`
        SELECT clave_protegida
        FROM dbo.SIS_LICENCIA_SOFTWARE
        WHERE id_licencia = @id;
      `);

    if (!resultado.recordset.length) {
      await registrarAuditoriaClave(
        pool,
        req,
        req.params.id,
        "No encontrada"
      );

      return res.status(404).json({
        mensaje: "La licencia no existe.",
      });
    }

    if (!resultado.recordset[0].clave_protegida) {
      await registrarAuditoriaClave(
        pool,
        req,
        req.params.id,
        "Sin clave"
      );

      return res.status(404).json({
        mensaje: "La licencia no tiene una clave registrada.",
      });
    }

    let clave;

    try {
      clave = descifrar(resultado.recordset[0].clave_protegida);
    } catch (error) {
      await registrarAuditoriaClave(
        pool,
        req,
        req.params.id,
        "Error descifrado"
      );

      throw error;
    }

    // Si la auditoría falla, la clave no se entrega.
    await registrarAuditoriaClave(
      pool,
      req,
      req.params.id,
      "Correcto"
    );

    return res.json({ clave });
  } catch (error) {
    console.error(
      "Error al consultar clave de licencia:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible visualizar la clave de licencia.",
    });
  }
});

// EDITAR LICENCIA
// PUT /api/software/:id

router.put("/:id", async (req, res) => {
  if (!validarId(req.params.id)) {
    return res.status(400).json({
      mensaje: "El identificador de licencia no es válido.",
    });
  }

  const idUsuario = obtenerUsuarioId(req);

  if (!idUsuario) {
    return res.status(401).json({
      mensaje: "No se pudo identificar al usuario autenticado.",
    });
  }

  const datos = req.body || {};

  const nombre = typeof datos.nombre_software === "string"
    ? datos.nombre_software.trim()
    : "";

  const fabricante = typeof datos.fabricante === "string"
    ? datos.fabricante.trim()
    : "";

  const version = typeof datos.version === "string"
    ? datos.version.trim()
    : "";

  const tipo = typeof datos.tipo_licencia === "string"
    ? datos.tipo_licencia.trim()
    : "";

  const factura = typeof datos.numero_factura === "string"
    ? datos.numero_factura.trim()
    : "";

  const observaciones = typeof datos.observaciones === "string"
    ? datos.observaciones.trim()
    : "";

  if (
    !validarTexto(nombre, 300, true) ||
    !validarTexto(fabricante, 200) ||
    !validarTexto(version, 100) ||
    !validarTexto(tipo, 100) ||
    !validarTexto(factura, 100, true) ||
    !validarTexto(observaciones, 1000)
  ) {
    return res.status(400).json({
      mensaje: "Revisa los campos obligatorios o la longitud de los datos.",
    });
  }

  if (!validarId(datos.id_proveedor)) {
    return res.status(400).json({
      mensaje: "Selecciona un proveedor válido.",
    });
  }

  if (!fechaValida(datos.fecha_compra)) {
    return res.status(400).json({
      mensaje: "La fecha de compra no es válida.",
    });
  }

  if (
    datos.fecha_vencimiento &&
    !fechaValida(datos.fecha_vencimiento)
  ) {
    return res.status(400).json({
      mensaje: "La fecha de vencimiento no es válida.",
    });
  }

  if (
    datos.fecha_vencimiento &&
    datos.fecha_vencimiento < datos.fecha_compra
  ) {
    return res.status(400).json({
      mensaje: "La fecha de vencimiento no puede ser anterior a la compra.",
    });
  }

  const nuevaClave = typeof datos.clave_protegida === "string"
    ? datos.clave_protegida.trim()
    : "";

  if (!validarTexto(nuevaClave, 10000)) {
    return res.status(400).json({
      mensaje: "La clave de licencia excede la longitud permitida.",
    });
  }

  let transaccion;

  try {
    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const actual = await transaccion.request()
      .input("id", sql.BigInt, req.params.id)
      .query(`
        SELECT
          id_licencia,
          id_proveedor,
          numero_factura,
          fecha_compra,
          fecha_vencimiento,
          estado_licencia
        FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, HOLDLOCK)
        WHERE id_licencia = @id;
      `);

    if (!actual.recordset.length) {
      await transaccion.rollback();

      return res.status(404).json({
        mensaje: "La licencia no existe.",
      });
    }

    const licenciaActual = actual.recordset[0];
    const estadoAnterior = licenciaActual.estado_licencia;

    if (estadoAnterior === "Baja") {
      await transaccion.rollback();

      return res.status(400).json({
        mensaje: "No se puede editar una licencia dada de baja.",
      });
    }

    const proveedor = await transaccion.request()
      .input("proveedor", sql.BigInt, datos.id_proveedor)
      .query(`
        SELECT id_proveedor
        FROM dbo.SIS_PROVEEDOR
        WHERE id_proveedor = @proveedor;
      `);

    if (!proveedor.recordset.length) {
      await transaccion.rollback();

      return res.status(400).json({
        mensaje: "El proveedor seleccionado no existe.",
      });
    }

    // Una licencia asignada no puede cambiar sus datos de adquisición,
    // vencimiento ni clave mientras esté vinculada a una instalación.

    if (estadoAnterior === "Asignada") {
      const fechaCompraActual = licenciaActual.fecha_compra
        ? new Date(licenciaActual.fecha_compra).toISOString().slice(0, 10)
        : null;

      const fechaVencimientoActual = licenciaActual.fecha_vencimiento
        ? new Date(licenciaActual.fecha_vencimiento).toISOString().slice(0, 10)
        : null;

      const datosAdquisicionModificados =
        String(licenciaActual.id_proveedor) !== String(datos.id_proveedor) ||
        (licenciaActual.numero_factura || "") !== factura ||
        fechaCompraActual !== datos.fecha_compra ||
        fechaVencimientoActual !== (datos.fecha_vencimiento || null);

      if (datosAdquisicionModificados || nuevaClave) {
        await transaccion.rollback();

        return res.status(409).json({
          mensaje:
            "La licencia está asignada a una instalación. No se pueden modificar su proveedor, factura, fechas de adquisición o clave hasta liberarla.",
        });
      }
    }

    const parametros = transaccion.request()
      .input("id", sql.BigInt, req.params.id)
      .input("nombre", sql.NVarChar(300), nombre)
      .input("fabricante", sql.NVarChar(200), fabricante || null)
      .input("version", sql.NVarChar(100), version || null)
      .input("tipo", sql.NVarChar(100), tipo || null)
      .input("proveedor", sql.BigInt, datos.id_proveedor)
      .input("factura", sql.NVarChar(100), factura)
      .input("compra", sql.Date, fechaSql(datos.fecha_compra))
      .input(
        "vencimiento",
        sql.Date,
        fechaSql(datos.fecha_vencimiento)
      )
      .input(
        "observaciones",
        sql.NVarChar(1000),
        observaciones || null
      );

    let consultaClave = "";

    if (nuevaClave) {
      parametros.input(
        "clave",
        sql.NVarChar(sql.MAX),
        cifrar(nuevaClave)
      );

      consultaClave = ", clave_protegida = @clave";
    }

    await parametros.query(`
      UPDATE dbo.SIS_LICENCIA_SOFTWARE
      SET
        nombre_software = @nombre,
        fabricante = @fabricante,
        version = @version,
        tipo_licencia = @tipo,
        id_proveedor = @proveedor,
        numero_factura = @factura,
        fecha_compra = @compra,
        fecha_vencimiento = @vencimiento,
        observaciones = @observaciones
        ${consultaClave}
      WHERE id_licencia = @id;
    `);

    await registrarMovimiento(transaccion, {
      id_licencia: req.params.id,
      id_usuario: idUsuario,
      tipo_movimiento: "Actualización",
      estado_anterior: estadoAnterior,
      estado_nuevo: estadoAnterior,
      observaciones: "Se actualizaron los datos de la licencia.",
    });

    await transaccion.commit();

    return res.json({
      mensaje: "Licencia actualizada correctamente.",
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch {}
    }

    console.error("Error al actualizar licencia:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible actualizar la licencia.",
    });
  }
});

// DAR DE BAJA LICENCIA
// PATCH /api/software/:id/baja

router.patch("/:id/baja", async (req, res) => {
  if (!validarId(req.params.id)) {
    return res.status(400).json({
      mensaje: "El identificador de licencia no es válido.",
    });
  }

  const idUsuario = obtenerUsuarioId(req);

  if (!idUsuario) {
    return res.status(401).json({
      mensaje: "No se pudo identificar al usuario autenticado.",
    });
  }

  let transaccion;

  try {
    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const actual = await transaccion.request()
      .input("id", sql.BigInt, req.params.id)
      .query(`
        SELECT
          id_licencia,
          estado_licencia
        FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, HOLDLOCK)
        WHERE id_licencia = @id;
      `);

    if (!actual.recordset.length) {
      await transaccion.rollback();

      return res.status(404).json({
        mensaje: "La licencia no existe.",
      });
    }

    const estadoAnterior = actual.recordset[0].estado_licencia;

    if (estadoAnterior === "Baja") {
      await transaccion.rollback();

      return res.status(400).json({
        mensaje: "La licencia ya se encuentra dada de baja.",
      });
    }

    if (estadoAnterior === "Asignada") {
      await transaccion.rollback();

      return res.status(409).json({
        mensaje:
          "No se puede dar de baja una licencia que está asignada a una instalación.",
      });
    }

    await transaccion.request()
      .input("id", sql.BigInt, req.params.id)
      .query(`
        UPDATE dbo.SIS_LICENCIA_SOFTWARE
        SET estado_licencia = N'Baja'
        WHERE id_licencia = @id;
      `);

    await registrarMovimiento(transaccion, {
      id_licencia: req.params.id,
      id_usuario: idUsuario,
      tipo_movimiento: "Baja",
      estado_anterior: estadoAnterior,
      estado_nuevo: "Baja",
      observaciones: "Se dio de baja la licencia.",
    });

    await transaccion.commit();

    return res.json({
      mensaje: "Licencia dada de baja correctamente.",
    });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch {}
    }

    console.error("Error al dar de baja licencia:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible dar de baja la licencia.",
    });
  }
});

module.exports = router;
