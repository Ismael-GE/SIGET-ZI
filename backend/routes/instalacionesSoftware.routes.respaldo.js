
const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

// ============================================
// CIFRADO DE CLAVES DE LICENCIA
// ============================================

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

// ============================================
// VALIDACIONES DE INSTALACIONES
// ============================================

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

// ============================================
// CONSULTAR INSTALACIONES
// Nunca devuelve claves cifradas ni descifradas.
// ============================================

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

// ============================================
// REGISTRAR INSTALACIÓN
// ============================================

router.post("/", async (req, res) => {
  try {
    const b = req.body || {};
    const idActivo = Number(b.id_activo);

    const errorValidacion = validarDatosInstalacion(b, idActivo);

    if (errorValidacion) {
      return res.status(400).json({
        mensaje: errorValidacion,
      });
    }

    const pool = await connectDB();

    const result = await pool
      .request()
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

    return res.status(201).json({
      mensaje: "Instalación registrada.",
      id_instalacion: result.recordset[0].id_instalacion,
    });
  } catch (error) {
    console.error("Error al registrar instalación:", error.message);

    return res.status(500).json({
      mensaje: error.message.includes("DATA_ENCRYPTION_KEY")
        ? error.message
        : "No fue posible registrar la instalación.",
    });
  }
});

// ============================================
// ACTUALIZAR INSTALACIÓN
// ============================================

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body || {};
    const idActivo = Number(b.id_activo);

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

    const pool = await connectDB();

    const result = await pool
      .request()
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
      return res.status(404).json({
        mensaje: "No se encontró la instalación.",
      });
    }

    return res.json({
      mensaje: "Instalación actualizada.",
    });
  } catch (error) {
    console.error("Error al actualizar instalación:", error.message);

    return res.status(500).json({
      mensaje: error.message.includes("DATA_ENCRYPTION_KEY")
        ? error.message
        : "No fue posible actualizar la instalación.",
    });
  }
});

// ============================================
// ELIMINAR INSTALACIÓN
// ============================================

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
