
const express = require("express");
const crypto = require("crypto");
const router = express.Router();

const { connectDB, sql } = require("../config/database");

// ======================================================
// CIFRADO Y DESCIFRADO DE CLAVES
// Se conserva AES-256-GCM y el formato existente.
// ======================================================

function claveCifrado() {
  const valor = process.env.DATA_ENCRYPTION_KEY || "";

  if (!/^[a-fA-F0-9]{64}$/.test(valor)) {
    throw new Error(
      "DATA_ENCRYPTION_KEY debe contener una cadena hexadecimal de 64 caracteres."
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

// ======================================================
// VALIDACIONES
// ======================================================

function fechaValida(fecha) {
  if (typeof fecha !== "string") return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const fechaUTC = new Date(`${fecha}T00:00:00Z`);

  return (
    !Number.isNaN(fechaUTC.getTime()) &&
    fechaUTC.toISOString().slice(0, 10) === fecha
  );
}

function textoOpcionalValido(valor, longitudMaxima) {
  return (
    valor === undefined ||
    valor === null ||
    (
      typeof valor === "string" &&
      valor.length <= longitudMaxima
    )
  );
}

function validarLicencia(b) {
  if (
    !b ||
    typeof b !== "object" ||
    Array.isArray(b)
  ) {
    return "Los datos de la licencia no son válidos.";
  }

  if (
    typeof b.nombre_software !== "string" ||
    !b.nombre_software.trim()
  ) {
    return "El nombre del software es obligatorio.";
  }

  if (b.nombre_software.trim().length > 300) {
    return "El nombre del software no puede superar 300 caracteres.";
  }

  if (!textoOpcionalValido(b.fabricante, 200)) {
    return "El fabricante no es válido o supera 200 caracteres.";
  }

  if (!textoOpcionalValido(b.version, 100)) {
    return "La versión no es válida o supera 100 caracteres.";
  }

  if (!textoOpcionalValido(b.tipo_licencia, 100)) {
    return "El tipo de licencia no es válido o supera 100 caracteres.";
  }

  if (
    typeof b.clave_protegida !== "string" ||
    !b.clave_protegida.trim()
  ) {
    return "La clave individual de licencia es obligatoria.";
  }

  if (b.clave_protegida.length > 900) {
    return "La clave supera la longitud permitida.";
  }

  const idProveedor = Number(b.id_proveedor);

  if (
    !Number.isSafeInteger(idProveedor) ||
    idProveedor <= 0
  ) {
    return "Debes seleccionar un proveedor válido.";
  }

  if (
    typeof b.numero_factura !== "string" ||
    !b.numero_factura.trim()
  ) {
    return "El número de factura es obligatorio.";
  }

  if (b.numero_factura.trim().length > 100) {
    return "El número de factura no puede superar 100 caracteres.";
  }

  if (!fechaValida(b.fecha_compra)) {
    return "La fecha de compra no es válida.";
  }

  if (
    b.fecha_vencimiento !== undefined &&
    b.fecha_vencimiento !== null &&
    b.fecha_vencimiento !== "" &&
    !fechaValida(b.fecha_vencimiento)
  ) {
    return "La fecha de vencimiento no es válida.";
  }

  if (
    b.fecha_vencimiento &&
    b.fecha_vencimiento < b.fecha_compra
  ) {
    return "El vencimiento no puede ser anterior a la fecha de compra.";
  }

  if (!textoOpcionalValido(b.observaciones, 1000)) {
    return "Las observaciones no son válidas o superan 1000 caracteres.";
  }

  return null;
}

// ======================================================
// AUDITORÍA DE CONSULTA Y MODIFICACIÓN DE CLAVES
//
// Puede utilizar:
// - El pool normal de SQL Server.
// - Una transacción existente.
//
// No registra nunca el contenido de la clave.
// ======================================================

async function registrarAuditoriaClave(
  pool,
  idUsuario,
  idLicencia,
  direccionIp,
  resultado,
  descripcion,
  accion = "Visualizar clave de licencia",
  conexion = pool
) {
  await conexion.request()
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("modulo", sql.NVarChar(80), "Software y licencias")
    .input("accion", sql.NVarChar(100), accion)
    .input("tabla_afectada", sql.NVarChar(128), "SIS_LICENCIA_SOFTWARE")
    .input("id_registro_afectado", sql.BigInt, idLicencia)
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

// ======================================================
// VALIDAR AUTORIZACIÓN PARA VISUALIZAR CLAVES
//
// Administrador:
// - Usuario activo.
// - Colaborador activo.
// - Asignación de rol activa y vigente.
// - Rol Administrador habilitado.
//
// Técnico u otro usuario autorizado:
// - Usuario activo.
// - Colaborador activo.
// - Asignación de rol activa y vigente.
// - Rol habilitado.
// - Permiso individual autorizado y habilitado.
// ======================================================

async function tienePermisoVerClaves(pool, idUsuario) {
  const resultado = await pool.request()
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

  return Boolean(resultado.recordset[0]?.autorizado);
}

// ======================================================
// CONSULTAR INVENTARIO DE LICENCIAS
// Nunca devuelve claves cifradas ni descifradas.
// ======================================================

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        l.id_licencia,
        l.nombre_software,
        l.fabricante,
        l.version,
        l.tipo_licencia,
        l.id_proveedor,
        p.razon_social,
        l.numero_factura,
        l.fecha_compra,
        l.fecha_vencimiento,
        l.estado_licencia,
        l.fecha_registro,
        l.observaciones,
        CAST(
          CASE
            WHEN l.clave_protegida IS NOT NULL
              AND LEN(l.clave_protegida) > 0
            THEN 1
            ELSE 0
          END AS BIT
        ) AS clave_registrada
      FROM dbo.SIS_LICENCIA_SOFTWARE l
      INNER JOIN dbo.SIS_PROVEEDOR p
        ON p.id_proveedor = l.id_proveedor
      ORDER BY l.id_licencia DESC;
    `);

    return res.json(resultado.recordset);

  } catch (error) {
    console.error(
      "Error al consultar inventario de licencias:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar el inventario de licencias.",
    });
  }
});

// ======================================================
// REGISTRAR LICENCIA INDIVIDUAL
//
// Crea la licencia y su movimiento de alta
// dentro de una misma transacción.
//
// La auditoría general de esta operación
// corresponde al middleware de server.js.
// ======================================================

router.post("/", async (req, res) => {
  let transaccion;

  try {
    const b = req.body || {};
    const idUsuario = Number(req.usuario?.id_usuario);

    const errorValidacion = validarLicencia(b);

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

    const proveedor = await new sql.Request(transaccion)
      .input("id_proveedor", sql.BigInt, Number(b.id_proveedor))
      .query(`
        SELECT id_proveedor
        FROM dbo.SIS_PROVEEDOR
        WHERE id_proveedor = @id_proveedor
          AND estado_proveedor = N'Activo';
      `);

    if (proveedor.recordset.length === 0) {
      throw new Error(
        "El proveedor seleccionado no existe o está inactivo."
      );
    }

    const claveProtegida = cifrar(b.clave_protegida.trim());

    const resultado = await new sql.Request(transaccion)
      .input("nombre_software", sql.NVarChar(300), b.nombre_software.trim())
      .input("fabricante", sql.NVarChar(200), b.fabricante?.trim() || null)
      .input("version", sql.NVarChar(100), b.version?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(100), b.tipo_licencia?.trim() || null)
      .input("clave_protegida", sql.NVarChar(sql.MAX), claveProtegida)
      .input("id_proveedor", sql.BigInt, Number(b.id_proveedor))
      .input("numero_factura", sql.NVarChar(100), b.numero_factura.trim())
      .input("fecha_compra", sql.Date, b.fecha_compra)
      .input("fecha_vencimiento", sql.Date, b.fecha_vencimiento || null)
      .input("observaciones", sql.NVarChar(1000), b.observaciones?.trim() || null)
      .query(`
        INSERT INTO dbo.SIS_LICENCIA_SOFTWARE (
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
          observaciones
        )
        OUTPUT
          INSERTED.id_licencia,
          INSERTED.estado_licencia
        VALUES (
          @nombre_software,
          @fabricante,
          @version,
          @tipo_licencia,
          @clave_protegida,
          @id_proveedor,
          @numero_factura,
          @fecha_compra,
          @fecha_vencimiento,
          CASE
            WHEN @fecha_vencimiento IS NOT NULL
              AND @fecha_vencimiento < CONVERT(DATE, SYSDATETIME())
            THEN N'Vencida'
            ELSE N'Disponible'
          END,
          @observaciones
        );
      `);

    const licencia = resultado.recordset[0];
    const idLicencia = licencia.id_licencia;
    const estadoNuevo = licencia.estado_licencia;

    await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("tipo_movimiento", sql.NVarChar(50), "Alta")
      .input("estado_nuevo", sql.NVarChar(20), estadoNuevo)
      .input(
        "observaciones",
        sql.NVarChar(sql.MAX),
        `Registro inicial de licencia ${b.nombre_software.trim()}. Factura: ${b.numero_factura.trim()}.`
      )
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
          NULL,
          @id_usuario,
          @tipo_movimiento,
          SYSDATETIME(),
          NULL,
          @estado_nuevo,
          @observaciones
        );
      `);

    await transaccion.commit();
    transaccion = null;

    return res.status(201).json({
      mensaje: "Licencia registrada correctamente en el inventario.",
      id_licencia: idLicencia,
      estado_licencia: estadoNuevo,
    });

  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error(
          "Error al revertir registro de licencia:",
          errorRollback.message
        );
      }
    }

    console.error("Error al registrar licencia:", error.message);

    if (error.message.includes("DATA_ENCRYPTION_KEY")) {
      return res.status(500).json({
        mensaje: error.message,
      });
    }

    if (error.message.includes("proveedor seleccionado")) {
      return res.status(400).json({
        mensaje: error.message,
      });
    }

    return res.status(500).json({
      mensaje: "No fue posible registrar la licencia.",
    });
  }
});

// ======================================================
// EDITAR LICENCIA
//
// Conserva la clave si no se proporciona una nueva.
// Registra el movimiento de edición.
//
// Si se reemplaza la clave, la auditoría especial
// se guarda dentro de la misma transacción.
// ======================================================

router.put("/:id", async (req, res) => {
  let transaccion;

  try {
    const idLicencia = Number(req.params.id);
    const idUsuario = Number(req.usuario?.id_usuario);
    const b = req.body || {};

    if (
      !Number.isSafeInteger(idLicencia) ||
      idLicencia <= 0
    ) {
      return res.status(400).json({
        mensaje: "Identificador de licencia no válido.",
      });
    }

    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
      return res.status(401).json({
        mensaje: "No se pudo identificar al usuario autenticado.",
      });
    }

    if (
      !b ||
      typeof b !== "object" ||
      Array.isArray(b)
    ) {
      return res.status(400).json({
        mensaje: "Los datos de la licencia no son válidos.",
      });
    }

    if (
      typeof b.nombre_software !== "string" ||
      !b.nombre_software.trim() ||
      b.nombre_software.trim().length > 300
    ) {
      return res.status(400).json({
        mensaje: "El nombre del software es obligatorio y no debe superar 300 caracteres.",
      });
    }

    if (!textoOpcionalValido(b.fabricante, 200)) {
      return res.status(400).json({
        mensaje: "El fabricante no es válido o supera 200 caracteres.",
      });
    }

    if (!textoOpcionalValido(b.version, 100)) {
      return res.status(400).json({
        mensaje: "La versión no es válida o supera 100 caracteres.",
      });
    }

    if (!textoOpcionalValido(b.tipo_licencia, 100)) {
      return res.status(400).json({
        mensaje: "El tipo de licencia no es válido o supera 100 caracteres.",
      });
    }

    const idProveedor = Number(b.id_proveedor);

    if (
      !Number.isSafeInteger(idProveedor) ||
      idProveedor <= 0
    ) {
      return res.status(400).json({
        mensaje: "Debes seleccionar un proveedor válido.",
      });
    }

    if (
      typeof b.numero_factura !== "string" ||
      !b.numero_factura.trim() ||
      b.numero_factura.trim().length > 100
    ) {
      return res.status(400).json({
        mensaje: "El número de factura es obligatorio y no debe superar 100 caracteres.",
      });
    }

    if (!fechaValida(b.fecha_compra)) {
      return res.status(400).json({
        mensaje: "La fecha de compra no es válida.",
      });
    }

    if (
      b.fecha_vencimiento !== undefined &&
      b.fecha_vencimiento !== null &&
      b.fecha_vencimiento !== "" &&
      !fechaValida(b.fecha_vencimiento)
    ) {
      return res.status(400).json({
        mensaje: "La fecha de vencimiento no es válida.",
      });
    }

    if (
      b.fecha_vencimiento &&
      b.fecha_vencimiento < b.fecha_compra
    ) {
      return res.status(400).json({
        mensaje: "El vencimiento no puede ser anterior a la fecha de compra.",
      });
    }

    if (!textoOpcionalValido(b.observaciones, 1000)) {
      return res.status(400).json({
        mensaje: "Las observaciones no son válidas o superan 1000 caracteres.",
      });
    }

    if (
      b.clave_protegida !== undefined &&
      b.clave_protegida !== null &&
      typeof b.clave_protegida !== "string"
    ) {
      return res.status(400).json({
        mensaje: "La clave de licencia no es válida.",
      });
    }

    const claveNueva =
      typeof b.clave_protegida === "string"
        ? b.clave_protegida.trim()
        : "";

    if (claveNueva.length > 900) {
      return res.status(400).json({
        mensaje: "La clave supera la longitud permitida.",
      });
    }

    const pool = await connectDB();

    transaccion = new sql.Transaction(pool);
    await transaccion.begin();

    const existente = await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        SELECT
          id_licencia,
          estado_licencia
        FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, ROWLOCK)
        WHERE id_licencia = @id_licencia;
      `);

    if (existente.recordset.length === 0) {
      throw new Error("LICENCIA_NO_ENCONTRADA");
    }

    const estadoAnterior =
      existente.recordset[0].estado_licencia;

    if (estadoAnterior === "Baja") {
      throw new Error("LICENCIA_DADA_DE_BAJA");
    }

    if (estadoAnterior === "Asignada" && claveNueva) {
      throw new Error("LICENCIA_ASIGNADA_NO_CAMBIAR_CLAVE");
    }

    const proveedor = await new sql.Request(transaccion)
      .input("id_proveedor", sql.BigInt, idProveedor)
      .query(`
        SELECT id_proveedor
        FROM dbo.SIS_PROVEEDOR
        WHERE id_proveedor = @id_proveedor
          AND estado_proveedor = N'Activo';
      `);

    if (proveedor.recordset.length === 0) {
      throw new Error("PROVEEDOR_NO_DISPONIBLE");
    }

    const claveCifrada = claveNueva
      ? cifrar(claveNueva)
      : null;

    const actualizacion = await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .input("nombre_software", sql.NVarChar(300), b.nombre_software.trim())
      .input("fabricante", sql.NVarChar(200), b.fabricante?.trim() || null)
      .input("version", sql.NVarChar(100), b.version?.trim() || null)
      .input("tipo_licencia", sql.NVarChar(100), b.tipo_licencia?.trim() || null)
      .input("clave_protegida", sql.NVarChar(sql.MAX), claveCifrada)
      .input("id_proveedor", sql.BigInt, idProveedor)
      .input("numero_factura", sql.NVarChar(100), b.numero_factura.trim())
      .input("fecha_compra", sql.Date, b.fecha_compra)
      .input("fecha_vencimiento", sql.Date, b.fecha_vencimiento || null)
      .input("observaciones", sql.NVarChar(1000), b.observaciones?.trim() || null)
      .input("estado_anterior", sql.NVarChar(20), estadoAnterior)
      .query(`
        UPDATE dbo.SIS_LICENCIA_SOFTWARE
        SET
          nombre_software = @nombre_software,
          fabricante = @fabricante,
          version = @version,
          tipo_licencia = @tipo_licencia,
          clave_protegida = COALESCE(@clave_protegida, clave_protegida),
          id_proveedor = @id_proveedor,
          numero_factura = @numero_factura,
          fecha_compra = @fecha_compra,
          fecha_vencimiento = @fecha_vencimiento,
          observaciones = @observaciones,
          estado_licencia =
            CASE
              WHEN @estado_anterior = N'Asignada'
                THEN N'Asignada'
              WHEN @fecha_vencimiento IS NOT NULL
                AND @fecha_vencimiento < CONVERT(DATE, SYSDATETIME())
                THEN N'Vencida'
              ELSE N'Disponible'
            END
        OUTPUT INSERTED.estado_licencia AS estado_nuevo
        WHERE id_licencia = @id_licencia;
      `);

    const estadoNuevo = actualizacion.recordset[0].estado_nuevo;

    await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("tipo_movimiento", sql.NVarChar(50), "Edición")
      .input("estado_anterior", sql.NVarChar(20), estadoAnterior)
      .input("estado_nuevo", sql.NVarChar(20), estadoNuevo)
      .input(
        "observaciones",
        sql.NVarChar(sql.MAX),
        claveNueva
          ? "Edición de datos de licencia y reemplazo de clave."
          : "Edición de datos de licencia. Se conservó la clave registrada."
      )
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
          NULL,
          @id_usuario,
          @tipo_movimiento,
          SYSDATETIME(),
          @estado_anterior,
          @estado_nuevo,
          @observaciones
        );
      `);

    // Auditoría especial solamente cuando se reemplaza la clave.
    // Se guarda en la misma transacción de la edición.

    if (claveNueva) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        idLicencia,
        req.ip,
        "Correcto",
        "Se reemplazó la clave protegida de la licencia. No se registró el contenido de la clave.",
        "Modificar clave de licencia",
        transaccion
      );
    }

    await transaccion.commit();
    transaccion = null;

    return res.json({
      mensaje: "Licencia actualizada correctamente.",
      estado_licencia: estadoNuevo,
    });

  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir edición:", errorRollback.message);
      }
    }

    const errores = {
      LICENCIA_NO_ENCONTRADA: [
        404,
        "No se encontró la licencia."
      ],
      LICENCIA_DADA_DE_BAJA: [
        409,
        "No se puede editar una licencia que ya está dada de baja."
      ],
      LICENCIA_ASIGNADA_NO_CAMBIAR_CLAVE: [
        409,
        "No se puede reemplazar la clave mientras la licencia esté asignada a una instalación."
      ],
      PROVEEDOR_NO_DISPONIBLE: [
        400,
        "El proveedor seleccionado no existe o está inactivo."
      ],
    };

    if (errores[error.message]) {
      const [codigo, mensaje] = errores[error.message];
      return res.status(codigo).json({ mensaje });
    }

    console.error("Error al editar licencia:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible actualizar la licencia.",
    });
  }
});

// ======================================================
// DAR DE BAJA UNA LICENCIA
//
// No elimina físicamente el registro.
// Impide la baja de licencias asignadas.
// ======================================================

router.patch("/:id/baja", async (req, res) => {
  let transaccion;

  try {
    const idLicencia = Number(req.params.id);
    const idUsuario = Number(req.usuario?.id_usuario);

    if (!Number.isSafeInteger(idLicencia) || idLicencia <= 0) {
      return res.status(400).json({
        mensaje: "Identificador de licencia no válido.",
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

    const resultado = await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        SELECT
          id_licencia,
          estado_licencia
        FROM dbo.SIS_LICENCIA_SOFTWARE WITH (UPDLOCK, ROWLOCK)
        WHERE id_licencia = @id_licencia;
      `);

    if (resultado.recordset.length === 0) {
      throw new Error("LICENCIA_NO_ENCONTRADA");
    }

    const estadoAnterior = resultado.recordset[0].estado_licencia;

    if (estadoAnterior === "Baja") {
      throw new Error("LICENCIA_YA_DADA_DE_BAJA");
    }

    if (estadoAnterior === "Asignada") {
      throw new Error("LICENCIA_ASIGNADA");
    }

    const instalacionActiva = await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        SELECT TOP 1 id_instalacion
        FROM dbo.SIS_INSTALACION_SOFTWARE WITH (UPDLOCK, ROWLOCK)
        WHERE id_licencia = @id_licencia
          AND estado_instalacion = N'Activa';
      `);

    if (instalacionActiva.recordset.length > 0) {
      throw new Error("LICENCIA_CON_INSTALACION_ACTIVA");
    }

    await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        UPDATE dbo.SIS_LICENCIA_SOFTWARE
        SET estado_licencia = N'Baja'
        WHERE id_licencia = @id_licencia;
      `);

    await new sql.Request(transaccion)
      .input("id_licencia", sql.BigInt, idLicencia)
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("tipo_movimiento", sql.NVarChar(50), "Baja")
      .input("estado_anterior", sql.NVarChar(20), estadoAnterior)
      .input("estado_nuevo", sql.NVarChar(20), "Baja")
      .input(
        "observaciones",
        sql.NVarChar(1000),
        "Licencia dada de baja del inventario. Se conserva su registro histórico."
      )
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
          NULL,
          @id_usuario,
          @tipo_movimiento,
          SYSDATETIME(),
          @estado_anterior,
          @estado_nuevo,
          @observaciones
        );
      `);

    await transaccion.commit();
    transaccion = null;

    return res.json({
      mensaje: "Licencia dada de baja correctamente.",
      estado_licencia: "Baja",
    });

  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error al revertir baja:", errorRollback.message);
      }
    }

    const errores = {
      LICENCIA_NO_ENCONTRADA: [
        404,
        "No se encontró la licencia."
      ],
      LICENCIA_YA_DADA_DE_BAJA: [
        409,
        "Esta licencia ya se encuentra dada de baja."
      ],
      LICENCIA_ASIGNADA: [
        409,
        "No se puede dar de baja una licencia que está asignada."
      ],
      LICENCIA_CON_INSTALACION_ACTIVA: [
        409,
        "No se puede dar de baja: existe una instalación activa vinculada."
      ],
    };

    if (errores[error.message]) {
      const [codigo, mensaje] = errores[error.message];
      return res.status(codigo).json({ mensaje });
    }

    console.error("Error al dar de baja licencia:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible dar de baja la licencia.",
    });
  }
});

// ======================================================
// CONSULTAR HISTORIAL DE MOVIMIENTOS DE UNA LICENCIA
// ======================================================

router.get("/:id/movimientos", async (req, res) => {
  try {
    const idLicencia = Number(req.params.id);

    if (!Number.isSafeInteger(idLicencia) || idLicencia <= 0) {
      return res.status(400).json({
        mensaje: "Identificador de licencia no válido.",
      });
    }

    const pool = await connectDB();

    const resultado = await pool.request()
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        SELECT
          M.id_movimiento,
          M.id_licencia,
          M.id_instalacion,
          M.id_usuario,
          M.tipo_movimiento,
          M.fecha_hora,
          M.estado_anterior,
          M.estado_nuevo,
          M.observaciones
        FROM dbo.SIS_MOVIMIENTO_LICENCIA AS M
        WHERE M.id_licencia = @id_licencia
        ORDER BY M.fecha_hora DESC, M.id_movimiento DESC;
      `);

    return res.json(resultado.recordset);

  } catch (error) {
    console.error(
      "Error al consultar movimientos de licencia:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar el historial de movimientos.",
    });
  }
});

// ======================================================
// VISUALIZAR CLAVE DE LICENCIA
//
// Requiere autorización y registra auditoría.
// La clave nunca se devuelve si falla la auditoría.
// ======================================================

router.get("/:id/clave", async (req, res) => {
  try {
    const idLicencia = Number(req.params.id);
    const idUsuario = Number(req.usuario?.id_usuario);

    if (!Number.isSafeInteger(idLicencia) || idLicencia <= 0) {
      return res.status(400).json({
        mensaje: "Identificador de licencia no válido.",
      });
    }

    // Validar usuario antes de consultar permisos o auditar.
    if (!Number.isSafeInteger(idUsuario) || idUsuario <= 0) {
      return res.status(401).json({
        mensaje: "No se pudo identificar al usuario autenticado.",
      });
    }

    const pool = await connectDB();

    const autorizado = await tienePermisoVerClaves(
      pool,
      idUsuario
    );

    if (!autorizado) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        idLicencia,
        req.ip,
        "Denegado",
        "Intento de consulta sin autorización para visualizar la clave de una licencia."
      );

      return res.status(403).json({
        mensaje: "No tienes autorización para visualizar claves de licencia.",
      });
    }

    const resultado = await pool.request()
      .input("id_licencia", sql.BigInt, idLicencia)
      .query(`
        SELECT clave_protegida
        FROM dbo.SIS_LICENCIA_SOFTWARE
        WHERE id_licencia = @id_licencia;
      `);

    if (resultado.recordset.length === 0) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        idLicencia,
        req.ip,
        "No encontrado",
        "No se encontró la licencia solicitada."
      );

      return res.status(404).json({
        mensaje: "No se encontró la licencia.",
      });
    }

    const protegida = resultado.recordset[0].clave_protegida;

    if (!protegida) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        idLicencia,
        req.ip,
        "Sin clave",
        "La licencia no tiene una clave registrada."
      );

      return res.status(404).json({
        mensaje: "Esta licencia no tiene una clave registrada.",
      });
    }

    let clave;

    try {
      clave = descifrar(protegida);
    } catch (error) {
      await registrarAuditoriaClave(
        pool,
        idUsuario,
        idLicencia,
        req.ip,
        "Error",
        "No fue posible descifrar la clave de licencia."
      );

      throw error;
    }

    await registrarAuditoriaClave(
      pool,
      idUsuario,
      idLicencia,
      req.ip,
      "Correcto",
      "Clave de licencia visualizada correctamente."
    );

    return res.json({ clave });

  } catch (error) {
    console.error(
      "Error al visualizar clave del inventario:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible visualizar la clave de licencia.",
    });
  }
});

module.exports = router;
