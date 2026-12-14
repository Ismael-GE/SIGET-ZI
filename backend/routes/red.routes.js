
const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");
const net = require("node:net");

const ESTADO_VIGENTE = "Vigente";
const ESTADO_FINALIZADA = "Finalizada";

function validarFecha(fecha) {
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const date = new Date(`${fecha}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === fecha
  );
}

function limpiarTexto(valor) {
  if (valor == null) return null;
  const texto = String(valor).trim();
  return texto || null;
}

function validarDatosConfiguracion(b) {
  const idActivo = Number(b.id_activo);

  if (!Number.isSafeInteger(idActivo) || idActivo <= 0) {
    return "Selecciona un activo tecnológico válido.";
  }

  if (!validarFecha(b.fecha_inicio)) {
    return "La fecha de inicio no es válida.";
  }

  const ip = limpiarTexto(b.direccion_ip) || "";
  if (ip && net.isIP(ip) === 0) {
    return "La dirección IP debe tener un formato IPv4 o IPv6 válido.";
  }

  const mac = limpiarTexto(b.direccion_mac) || "";
  if (mac && !/^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$/.test(mac)) {
    return "La dirección MAC no tiene un formato válido.";
  }

  const campos = [
    ["direccion_ip", ip, 45],
    ["direccion_mac", mac, 17],
    ["nombre_host", limpiarTexto(b.nombre_host), 100],
    ["vlan", limpiarTexto(b.vlan), 50],
    ["dominio", limpiarTexto(b.dominio), 150],
  ];

  for (const [nombre, valor, longitud] of campos) {
    if (valor != null && String(valor).length > longitud) {
      return `El campo ${nombre} supera la longitud permitida.`;
    }
  }

  return null;
}

function agregarParametrosConfiguracion(request, b) {
  return request
    .input("id_activo", sql.BigInt, Number(b.id_activo))
    .input("direccion_ip", sql.VarChar(45), limpiarTexto(b.direccion_ip))
    .input("direccion_mac", sql.VarChar(17), limpiarTexto(b.direccion_mac))
    .input("nombre_host", sql.NVarChar(100), limpiarTexto(b.nombre_host))
    .input("vlan", sql.NVarChar(50), limpiarTexto(b.vlan))
    .input("dominio", sql.NVarChar(150), limpiarTexto(b.dominio))
    .input("fecha_inicio", sql.Date, b.fecha_inicio);
}

async function revertirTransaccion(transaction) {
  try {
    await transaction.rollback();
  } catch (_) {
    // La transacción pudo haberse revertido previamente.
  }
}

// Consultar configuraciones actuales e históricas.
router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        id_configuracion_red AS id,
        id_configuracion_red,
        id_activo,
        direccion_ip,
        direccion_mac,
        nombre_host,
        vlan,
        dominio,
        fecha_inicio,
        fecha_fin,
        estado_configuracion
      FROM dbo.SIS_CONFIGURACION_RED
      ORDER BY fecha_inicio DESC, id_configuracion_red DESC;
    `);

    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar red:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar la configuración de red.",
    });
  }
});

// Registrar una configuración nueva como vigente.
router.post("/", async (req, res) => {
  let transaction;

  try {
    const b = req.body || {};
    const errorValidacion = validarDatosConfiguracion(b);

    if (errorValidacion) {
      return res.status(400).json({ mensaje: errorValidacion });
    }

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const request = agregarParametrosConfiguracion(
      new sql.Request(transaction),
      b
    );

    request.input(
      "estado_configuracion",
      sql.NVarChar(30),
      ESTADO_VIGENTE
    );

    const result = await request.query(`
      INSERT INTO dbo.SIS_CONFIGURACION_RED (
        id_activo,
        direccion_ip,
        direccion_mac,
        nombre_host,
        vlan,
        dominio,
        fecha_inicio,
        fecha_fin,
        estado_configuracion
      )
      OUTPUT INSERTED.id_configuracion_red
      VALUES (
        @id_activo,
        @direccion_ip,
        @direccion_mac,
        @nombre_host,
        @vlan,
        @dominio,
        @fecha_inicio,
        NULL,
        @estado_configuracion
      );
    `);

    await transaction.commit();

    return res.status(201).json({
      mensaje: "Configuración de red registrada.",
      id: result.recordset[0].id_configuracion_red,
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    console.error("Error al registrar configuración de red:", error.message);

    if (error.number === 547) {
      return res.status(400).json({
        mensaje: "El activo seleccionado no existe o no es válido.",
      });
    }

    return res.status(500).json({
      mensaje: "No fue posible registrar la configuración de red.",
    });
  }
});

// Actualizar solamente configuraciones vigentes.
router.put("/:id", async (req, res) => {
  let transaction;

  try {
    const id = Number(req.params.id);
    const b = req.body || {};

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const errorValidacion = validarDatosConfiguracion(b);

    if (errorValidacion) {
      return res.status(400).json({ mensaje: errorValidacion });
    }

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    // Bloquear la configuración para impedir actualizaciones simultáneas
    // o modificaciones de registros que ya no estén vigentes.
    const configuracion = await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("estado_vigente", sql.NVarChar(30), ESTADO_VIGENTE)
      .query(`
        SELECT
          id_configuracion_red,
          id_activo,
          direccion_ip,
          direccion_mac,
          nombre_host,
          vlan,
          dominio,
          fecha_inicio
        FROM dbo.SIS_CONFIGURACION_RED WITH (UPDLOCK, HOLDLOCK)
        WHERE id_configuracion_red = @id
          AND fecha_fin IS NULL
          AND estado_configuracion = @estado_vigente;
      `);

    if (configuracion.recordset.length === 0) {
      await transaction.rollback();

      return res.status(404).json({
        mensaje: "No se encontró una configuración vigente para actualizar.",
      });
    }

    const request = agregarParametrosConfiguracion(
      new sql.Request(transaction),
      b
    );

    request
      .input("id", sql.BigInt, id)
      .input("estado_configuracion", sql.NVarChar(30), ESTADO_VIGENTE);

    const result = await request.query(`
      UPDATE dbo.SIS_CONFIGURACION_RED
      SET
        id_activo = @id_activo,
        direccion_ip = @direccion_ip,
        direccion_mac = @direccion_mac,
        nombre_host = @nombre_host,
        vlan = @vlan,
        dominio = @dominio,
        fecha_inicio = @fecha_inicio,
        estado_configuracion = @estado_configuracion
      WHERE id_configuracion_red = @id
        AND fecha_fin IS NULL
        AND estado_configuracion = @estado_configuracion;

      SELECT @@ROWCOUNT AS filas;
    `);

    if (!result.recordset[0].filas) {
      await transaction.rollback();

      return res.status(404).json({
        mensaje: "No se encontró una configuración vigente para actualizar.",
      });
    }

    await transaction.commit();

    return res.json({
      mensaje: "Configuración de red actualizada.",
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    console.error("Error al actualizar red:", error.message);

    if (error.number === 547) {
      return res.status(400).json({
        mensaje: "El activo seleccionado no existe o no es válido.",
      });
    }

    return res.status(500).json({
      mensaje: "No fue posible actualizar la configuración de red.",
    });
  }
});

// Finalizar una configuración sin eliminar su historial.
router.patch("/:id/finalizar", async (req, res) => {
  let transaction;

  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido.",
      });
    }

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    // Bloquear y comprobar que el registro todavía esté vigente.
    const configuracion = await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("estado_vigente", sql.NVarChar(30), ESTADO_VIGENTE)
      .query(`
        SELECT id_configuracion_red
        FROM dbo.SIS_CONFIGURACION_RED WITH (UPDLOCK, HOLDLOCK)
        WHERE id_configuracion_red = @id
          AND fecha_fin IS NULL
          AND estado_configuracion = @estado_vigente;
      `);

    if (configuracion.recordset.length === 0) {
      await transaction.rollback();

      return res.status(404).json({
        mensaje: "No se encontró una configuración vigente para finalizar.",
      });
    }

    await new sql.Request(transaction)
      .input("id", sql.BigInt, id)
      .input("estado_finalizada", sql.NVarChar(30), ESTADO_FINALIZADA)
      .query(`
        UPDATE dbo.SIS_CONFIGURACION_RED
        SET
          fecha_fin = CAST(GETDATE() AS DATE),
          estado_configuracion = @estado_finalizada
        WHERE id_configuracion_red = @id
          AND fecha_fin IS NULL;
      `);

    await transaction.commit();

    return res.json({
      mensaje: "Configuración finalizada correctamente.",
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    console.error("Error al finalizar configuración de red:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible finalizar la configuración de red.",
    });
  }
});

module.exports = router;
