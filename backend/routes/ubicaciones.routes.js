
const express = require("express");
const router = express.Router();

const { connectDB, sql } = require("../config/database");

// ======================================================
// UTILIDADES DE VALIDACIÓN
// ======================================================

function esIdValido(valor) {
  return (
    valor !== undefined &&
    valor !== null &&
    /^\d+$/.test(String(valor)) &&
    BigInt(String(valor)) > 0n &&
    BigInt(String(valor)) <= 9223372036854775807n
  );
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

// ======================================================
// VALIDAR SEDE
// ======================================================

async function validarSede(pool, idSede) {
  const resultado = await pool
    .request()
    .input("id_sede", sql.BigInt, String(idSede))
    .query(`
      SELECT id_sede
      FROM dbo.CAT_SEDE
      WHERE id_sede = @id_sede
        AND habilitado = 1;
    `);

  return resultado.recordset.length > 0;
}

// ======================================================
// CONSULTAR UBICACIONES
// GET /api/ubicaciones
// ======================================================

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

// ======================================================
// REGISTRAR UBICACIÓN
// POST /api/ubicaciones
// ======================================================

router.post("/", async (req, res) => {
  try {
    const {
      id_sede,
      nombre,
      edificio,
      piso,
      zona,
      oficina,
      referencia,
      habilitado,
    } = req.body || {};

    if (!esIdValido(id_sede)) {
      return res.status(400).json({
        mensaje: "Debes seleccionar una sede válida.",
      });
    }

    if (typeof nombre !== "string" || !nombre.trim()) {
      return res.status(400).json({
        mensaje: "El nombre de la ubicación es obligatorio.",
      });
    }

    if (nombre.trim().length > 100) {
      return res.status(400).json({
        mensaje: "El nombre no puede superar 100 caracteres.",
      });
    }

    if (
      habilitado !== undefined &&
      !esBooleano(habilitado)
    ) {
      return res.status(400).json({
        mensaje: "El estado de la ubicación no es válido.",
      });
    }

    const datos = {
      nombre: nombre.trim(),
      edificio: textoOpcional(edificio, 100, "edificio"),
      piso: textoOpcional(piso, 30, "piso"),
      zona: textoOpcional(zona, 100, "zona"),
      oficina: textoOpcional(oficina, 50, "oficina"),
      referencia: textoOpcional(referencia, 250, "referencia"),
      habilitado: habilitado === undefined ? true : habilitado,
    };

    const pool = await connectDB();

    const sedeValida = await validarSede(pool, id_sede);

    if (!sedeValida) {
      return res.status(400).json({
        mensaje: "La sede seleccionada no existe o está deshabilitada.",
      });
    }

    const resultado = await pool
      .request()
      .input("id_sede", sql.BigInt, String(id_sede))
      .input("nombre", sql.NVarChar(100), datos.nombre)
      .input("edificio", sql.NVarChar(100), datos.edificio)
      .input("piso", sql.NVarChar(30), datos.piso)
      .input("zona", sql.NVarChar(100), datos.zona)
      .input("oficina", sql.NVarChar(50), datos.oficina)
      .input("referencia", sql.NVarChar(250), datos.referencia)
      .input("habilitado", sql.Bit, datos.habilitado)
      .query(`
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

    return res.status(201).json({
      mensaje: "Ubicación registrada correctamente.",
      id_ubicacion: resultado.recordset[0].id_ubicacion,
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al registrar ubicación:"
    );
  }
});

// ======================================================
// ACTUALIZAR UBICACIÓN
// PUT /api/ubicaciones/:id
// ======================================================

router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!esIdValido(id)) {
      return res.status(400).json({
        mensaje: "El identificador de la ubicación no es válido.",
      });
    }

    const {
      id_sede,
      nombre,
      edificio,
      piso,
      zona,
      oficina,
      referencia,
      habilitado,
    } = req.body || {};

    if (!esIdValido(id_sede)) {
      return res.status(400).json({
        mensaje: "Debes seleccionar una sede válida.",
      });
    }

    if (typeof nombre !== "string" || !nombre.trim()) {
      return res.status(400).json({
        mensaje: "El nombre de la ubicación es obligatorio.",
      });
    }

    if (nombre.trim().length > 100) {
      return res.status(400).json({
        mensaje: "El nombre no puede superar 100 caracteres.",
      });
    }

    if (!esBooleano(habilitado)) {
      return res.status(400).json({
        mensaje: "El estado de la ubicación no es válido.",
      });
    }

    const datos = {
      nombre: nombre.trim(),
      edificio: textoOpcional(edificio, 100, "edificio"),
      piso: textoOpcional(piso, 30, "piso"),
      zona: textoOpcional(zona, 100, "zona"),
      oficina: textoOpcional(oficina, 50, "oficina"),
      referencia: textoOpcional(referencia, 250, "referencia"),
    };

    const pool = await connectDB();

    const sedeValida = await validarSede(pool, id_sede);

    if (!sedeValida) {
      return res.status(400).json({
        mensaje: "La sede seleccionada no existe o está deshabilitada.",
      });
    }

    const resultado = await pool
      .request()
      .input("id", sql.BigInt, String(id))
      .input("id_sede", sql.BigInt, String(id_sede))
      .input("nombre", sql.NVarChar(100), datos.nombre)
      .input("edificio", sql.NVarChar(100), datos.edificio)
      .input("piso", sql.NVarChar(30), datos.piso)
      .input("zona", sql.NVarChar(100), datos.zona)
      .input("oficina", sql.NVarChar(50), datos.oficina)
      .input("referencia", sql.NVarChar(250), datos.referencia)
      .input("habilitado", sql.Bit, habilitado)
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
      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    return res.json({
      mensaje: "Ubicación actualizada correctamente.",
    });
  } catch (error) {
    return responderError(
      res,
      error,
      "Error al actualizar ubicación:"
    );
  }
});

// ======================================================
// CAMBIAR ESTADO
// PATCH /api/ubicaciones/:id/estado
// ======================================================

router.patch("/:id/estado", async (req, res) => {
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

    const resultado = await pool
      .request()
      .input("id", sql.BigInt, String(id))
      .input("habilitado", sql.Bit, habilitado)
      .query(`
        UPDATE dbo.CAT_UBICACION
        SET habilitado = @habilitado
        WHERE id_ubicacion = @id;

        SELECT @@ROWCOUNT AS filas_afectadas;
      `);

    if (!resultado.recordset[0]?.filas_afectadas) {
      return res.status(404).json({
        mensaje: "La ubicación solicitada no existe.",
      });
    }

    return res.json({
      mensaje: `Ubicación ${
        habilitado ? "habilitada" : "deshabilitada"
      } correctamente.`,
    });
  } catch (error) {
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
