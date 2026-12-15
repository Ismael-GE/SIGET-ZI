
const express = require("express");
const router = express.Router();

const { connectDB, sql } = require("../config/database");

// VALIDACIONES

function esIdValido(valor) {
  if (
    valor === undefined ||
    valor === null ||
    !/^\d+$/.test(String(valor))
  ) {
    return false;
  }

  try {
    const id = BigInt(String(valor));
    return id > 0n && id <= 9223372036854775807n;
  } catch (_) {
    return false;
  }
}

function esBooleano(valor) {
  return typeof valor === "boolean";
}

function textoOpcional(valor, maximo, campo) {
  if (valor === undefined || valor === null) return null;

  const texto = String(valor).trim();

  if (texto.length > maximo) {
    const error = new Error(
      `El campo ${campo} no puede superar ${maximo} caracteres.`
    );
    error.status = 400;
    throw error;
  }

  return texto || null;
}

function esDuplicado(error) {
  return (
    error.number === 2601 ||
    error.number === 2627 ||
    error.originalError?.info?.number === 2601 ||
    error.originalError?.info?.number === 2627
  );
}

function responderError(res, error, mensaje) {
  console.error(mensaje, error.message);

  if (esDuplicado(error)) {
    return res.status(409).json({
      mensaje:
        "Ya existe una ubicación con ese nombre dentro de la sede seleccionada.",
    });
  }

  return res.status(error.status || 500).json({
    mensaje:
      error.status === 400
        ? error.message
        : "No fue posible procesar la solicitud de ubicaciones.",
  });
}

async function revertirTransaccion(transaction) {
  try {
    await transaction.rollback();
  } catch (_) {
    // La transacción pudo haberse revertido previamente.
  }
}

// VALIDAR SEDE DENTRO DE LA TRANSACCIÓN

async function validarSede(transaction, idSede) {
  const resultado = await new sql.Request(transaction)
    .input("id_sede", sql.BigInt, String(idSede))
    .query(`
      SELECT id_sede
      FROM dbo.CAT_SEDE WITH (UPDLOCK, HOLDLOCK)
      WHERE id_sede = @id_sede
        AND habilitado = 1;
    `);

  return resultado.recordset.length > 0;
}

// VALIDAR Y PREPARAR DATOS

function validarDatosUbicacion(datos, requiereHabilitado = true) {
  const {
    id_sede,
    nombre,
    edificio,
    piso,
    zona,
    oficina,
    referencia,
    habilitado,
  } = datos;

  if (!esIdValido(id_sede)) {
    const error = new Error("Debes seleccionar una sede válida.");
    error.status = 400;
    throw error;
  }

  if (typeof nombre !== "string" || !nombre.trim()) {
    const error = new Error("El nombre de la ubicación es obligatorio.");
    error.status = 400;
    throw error;
  }

  if (nombre.trim().length > 100) {
    const error = new Error("El nombre no puede superar 100 caracteres.");
    error.status = 400;
    throw error;
  }

  if (
    requiereHabilitado &&
    habilitado !== undefined &&
    !esBooleano(habilitado)
  ) {
    const error = new Error("El estado de la ubicación no es válido.");
    error.status = 400;
    throw error;
  }

  if (requiereHabilitado && habilitado !== undefined && !esBooleano(habilitado)) {
    const error = new Error("El estado de la ubicación no es válido.");
    error.status = 400;
    throw error;
  }

  return {
    id_sede: String(id_sede),
    nombre: nombre.trim(),
    edificio: textoOpcional(edificio, 100, "edificio"),
    piso: textoOpcional(piso, 30, "piso"),
    zona: textoOpcional(zona, 100, "zona"),
    oficina: textoOpcional(oficina, 50, "oficina"),
    referencia: textoOpcional(referencia, 250, "referencia"),
    habilitado:
      habilitado === undefined ? true : habilitado,
  };
}

function agregarParametros(request, datos) {
  return request
    .input("id_sede", sql.BigInt, datos.id_sede)
    .input("nombre", sql.NVarChar(100), datos.nombre)
    .input("edificio", sql.NVarChar(100), datos.edificio)
    .input("piso", sql.NVarChar(30), datos.piso)
    .input("zona", sql.NVarChar(100), datos.zona)
    .input("oficina", sql.NVarChar(50), datos.oficina)
    .input("referencia", sql.NVarChar(250), datos.referencia)
    .input("habilitado", sql.Bit, datos.habilitado);
}

// CONSULTAR UBICACIONES
// GET /api/ubicaciones

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        u.id_ubicacion AS id,
        u.id_ubicacion,
        u.id_sede,
        s.nombre AS sede,
        u.nombre,
        u.edificio,
        u.piso,
        u.zona,
        u.oficina,
        u.referencia,
        u.habilitado
      FROM dbo.CAT_UBICACION u
      INNER JOIN dbo.CAT_SEDE s
        ON s.id_sede = u.id_sede
      ORDER BY
        s.nombre ASC,
        u.nombre ASC;
    `);

    return res.json(resultado.recordset);
  } catch (error) {
    console.error("Error al consultar ubicaciones:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible consultar las ubicaciones.",
    });
  }
});

// REGISTRAR UBICACIÓN
// POST /api/ubicaciones

router.post("/", async (req, res) => {
  let transaction;

  try {
    const datos = validarDatosUbicacion(req.body || {});

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);

    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const sedeValida = await validarSede(transaction, datos.id_sede);

    if (!sedeValida) {
      await revertirTransaccion(transaction);

      return res.status(400).json({
        mensaje: "La sede seleccionada no existe o está deshabilitada.",
      });
    }

    const resultado = await agregarParametros(
      new sql.Request(transaction),
      datos
    ).query(`
      INSERT INTO dbo.CAT_UBICACION
      (
        id_sede,
        nombre,
        edificio,
        piso,
        zona,
        oficina,
        referencia,
        habilitado
      )
      OUTPUT INSERTED.id_ubicacion
      VALUES
      (
        @id_sede,
        @nombre,
        @edificio,
        @piso,
        @zona,
        @oficina,
        @referencia,
        @habilitado
      );
    `);

    await transaction.commit();

    return res.status(201).json({
      mensaje: "Ubicación registrada correctamente.",
      id_ubicacion: resultado.recordset[0].id_ubicacion,
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    return responderError(
      res,
      error,
      "Error al registrar ubicación:"
    );
  }
});

// ACTUALIZAR UBICACIÓN
// PUT /api/ubicaciones/:id

router.put("/:id", async (req, res) => {
  let transaction;

  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({
        mensaje: "El identificador de la ubicación no es válido.",
      });
    }

    const datos = validarDatosUbicacion(req.body || {});

    if (!esBooleano(req.body?.habilitado)) {
      return res.status(400).json({
        mensaje: "El estado de la ubicación no es válido.",
      });
    }

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);

    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    // Bloquear la ubicación para evitar actualizaciones simultáneas.
    const ubicacion = await new sql.Request(transaction)
      .input("id", sql.BigInt, String(id))
      .query(`
        SELECT id_ubicacion
        FROM dbo.CAT_UBICACION WITH (UPDLOCK, HOLDLOCK)
        WHERE id_ubicacion = @id;
      `);

    if (ubicacion.recordset.length === 0) {
      await revertirTransaccion(transaction);

      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    const sedeValida = await validarSede(transaction, datos.id_sede);

    if (!sedeValida) {
      await revertirTransaccion(transaction);

      return res.status(400).json({
        mensaje: "La sede seleccionada no existe o está deshabilitada.",
      });
    }

    const resultado = await agregarParametros(
      new sql.Request(transaction),
      datos
    )
      .input("id", sql.BigInt, String(id))
      .query(`
        UPDATE dbo.CAT_UBICACION
        SET
          id_sede = @id_sede,
          nombre = @nombre,
          edificio = @edificio,
          piso = @piso,
          zona = @zona,
          oficina = @oficina,
          referencia = @referencia,
          habilitado = @habilitado
        WHERE id_ubicacion = @id;

        SELECT @@ROWCOUNT AS filas_afectadas;
      `);

    if (!resultado.recordset[0]?.filas_afectadas) {
      await revertirTransaccion(transaction);

      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    await transaction.commit();

    return res.json({
      mensaje: "Ubicación actualizada correctamente.",
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    return responderError(
      res,
      error,
      "Error al actualizar ubicación:"
    );
  }
});

// CAMBIAR ESTADO
// PATCH /api/ubicaciones/:id/estado

router.patch("/:id/estado", async (req, res) => {
  let transaction;

  try {
    const { id } = req.params;
    const { habilitado } = req.body || {};

    if (!esIdValido(id)) {
      return res.status(400).json({
        mensaje: "El identificador de la ubicación no es válido.",
      });
    }

    if (!esBooleano(habilitado)) {
      return res.status(400).json({
        mensaje: "Debes indicar un estado válido.",
      });
    }

    const pool = await connectDB();
    transaction = new sql.Transaction(pool);

    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    const ubicacion = await new sql.Request(transaction)
      .input("id", sql.BigInt, String(id))
      .query(`
        SELECT habilitado
        FROM dbo.CAT_UBICACION WITH (UPDLOCK, HOLDLOCK)
        WHERE id_ubicacion = @id;
      `);

    if (ubicacion.recordset.length === 0) {
      await revertirTransaccion(transaction);

      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    const resultado = await new sql.Request(transaction)
      .input("id", sql.BigInt, String(id))
      .input("habilitado", sql.Bit, habilitado)
      .query(`
        UPDATE dbo.CAT_UBICACION
        SET habilitado = @habilitado
        WHERE id_ubicacion = @id;

        SELECT @@ROWCOUNT AS filas_afectadas;
      `);

    if (!resultado.recordset[0]?.filas_afectadas) {
      await revertirTransaccion(transaction);

      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    await transaction.commit();

    return res.json({
      mensaje: `Ubicación ${
        habilitado ? "habilitada" : "deshabilitada"
      } correctamente.`,
    });
  } catch (error) {
    if (transaction) await revertirTransaccion(transaction);

    console.error(
      "Error al cambiar estado de ubicación:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible cambiar el estado de la ubicación.",
    });
  }
});

module.exports = router;
