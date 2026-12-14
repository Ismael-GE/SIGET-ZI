
const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

// ======================================================
// VALIDAR Y NORMALIZAR DATOS DEL COLABORADOR
// ======================================================

function prepararDatosColaborador(body, permitirDepartamentoNulo = false) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      error: "Los datos del colaborador no son válidos.",
    };
  }

  function validarTexto(valor, campo, maximo, obligatorio = false) {
    if (valor === undefined || valor === null) {
      if (obligatorio) {
        return { error: `${campo} es obligatorio.` };
      }

      return { valor: null };
    }

    if (typeof valor !== "string") {
      return { error: `${campo} debe ser texto.` };
    }

    const texto = valor.trim();

    if (obligatorio && !texto) {
      return { error: `${campo} es obligatorio.` };
    }

    if (texto.length > maximo) {
      return {
        error: `${campo} no puede superar ${maximo} caracteres.`,
      };
    }

    return { valor: texto || null };
  }

  const nombre = validarTexto(body.nombre, "El nombre", 100, true);
  if (nombre.error) return { error: nombre.error };

  const apellidos = validarTexto(
    body.apellidos,
    "Los apellidos",
    150,
    true
  );
  if (apellidos.error) return { error: apellidos.error };

  const correo = validarTexto(body.correo, "El correo", 254);
  if (correo.error) return { error: correo.error };

  const puesto = validarTexto(body.puesto, "El puesto", 100);
  if (puesto.error) return { error: puesto.error };

  const telefono = validarTexto(body.telefono, "El teléfono", 30);
  if (telefono.error) return { error: telefono.error };

  const estado = validarTexto(
    body.estado_colaborador,
    "El estado del colaborador",
    20,
    true
  );

  if (estado.error) return { error: estado.error };

  if (!["Activo", "Inactivo"].includes(estado.valor)) {
    return {
      error: "El estado del colaborador debe ser Activo o Inactivo.",
    };
  }

  let idDepartamento = null;

  const departamentoVacio =
    body.id_departamento === undefined ||
    body.id_departamento === null ||
    String(body.id_departamento).trim() === "";

  if (departamentoVacio) {
    if (!permitirDepartamentoNulo) {
      return {
        error: "El departamento es obligatorio.",
      };
    }
  } else {
    idDepartamento = Number(body.id_departamento);

    if (
      !Number.isSafeInteger(idDepartamento) ||
      idDepartamento <= 0
    ) {
      return {
        error: "El departamento seleccionado no tiene un identificador válido.",
      };
    }
  }

  return {
    datos: {
      id_departamento: idDepartamento,
      nombre: nombre.valor,
      apellidos: apellidos.valor,
      correo: correo.valor,
      puesto: puesto.valor,
      telefono: telefono.valor,
      estado_colaborador: estado.valor,
    },
  };
}

// ======================================================
// VALIDAR EXISTENCIA DEL DEPARTAMENTO
// ======================================================

async function validarDepartamento(pool, idDepartamento) {
  const resultado = await pool.request()
    .input("id_departamento", sql.BigInt, idDepartamento)
    .query(`
      SELECT id_departamento
      FROM dbo.CAT_DEPARTAMENTO
      WHERE id_departamento = @id_departamento;
    `);

  return resultado.recordset.length > 0;
}

// ======================================================
// CONSULTAR COLABORADORES
// ======================================================

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        c.id_colaborador,
        c.id_departamento,
        c.nombre,
        c.apellidos,
        c.correo,
        c.puesto,
        c.telefono,
        c.estado_colaborador,
        d.nombre AS departamento,
        d.id_direccion
      FROM dbo.SIS_COLABORADOR c
      LEFT JOIN dbo.CAT_DEPARTAMENTO d
        ON d.id_departamento = c.id_departamento
      ORDER BY c.apellidos, c.nombre;
    `);

    return res.json(result.recordset);
  } catch (error) {
    console.error(
      "Error al consultar colaboradores:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible consultar los colaboradores.",
    });
  }
});

// ======================================================
// REGISTRAR COLABORADOR
// ======================================================

router.post("/", async (req, res) => {
  try {
    const validacion = prepararDatosColaborador(req.body);

    if (validacion.error) {
      return res.status(400).json({
        mensaje: validacion.error,
      });
    }

    const b = validacion.datos;
    const pool = await connectDB();

    const departamentoExiste = await validarDepartamento(
      pool,
      b.id_departamento
    );

    if (!departamentoExiste) {
      return res.status(400).json({
        mensaje: "El departamento seleccionado no existe.",
      });
    }

    const result = await pool.request()
      .input("id_departamento", sql.BigInt, b.id_departamento)
      .input("nombre", sql.NVarChar(100), b.nombre)
      .input("apellidos", sql.NVarChar(150), b.apellidos)
      .input("correo", sql.NVarChar(254), b.correo)
      .input("puesto", sql.NVarChar(100), b.puesto)
      .input("telefono", sql.NVarChar(30), b.telefono)
      .input(
        "estado_colaborador",
        sql.NVarChar(20),
        b.estado_colaborador
      )
      .query(`
        INSERT INTO dbo.SIS_COLABORADOR
          (
            id_departamento,
            nombre,
            apellidos,
            correo,
            puesto,
            telefono,
            estado_colaborador
          )
        OUTPUT INSERTED.id_colaborador
        VALUES
          (
            @id_departamento,
            @nombre,
            @apellidos,
            @correo,
            @puesto,
            @telefono,
            @estado_colaborador
          );
      `);

    return res.status(201).json({
      mensaje: "Colaborador registrado.",
      id_colaborador: result.recordset[0].id_colaborador,
    });
  } catch (error) {
    console.error(
      "Error al registrar colaborador:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible registrar el colaborador.",
    });
  }
});

// ======================================================
// ACTUALIZAR COLABORADOR
// ======================================================

router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador de colaborador no válido.",
      });
    }

    const pool = await connectDB();

    // Consultar el registro actual antes de validar la actualización.
    const colaboradorActual = await pool.request()
      .input("id", sql.BigInt, id)
      .query(`
        SELECT
          id_colaborador,
          id_departamento,
          estado_colaborador
        FROM dbo.SIS_COLABORADOR
        WHERE id_colaborador = @id;
      `);

    if (colaboradorActual.recordset.length === 0) {
      return res.status(404).json({
        mensaje: "No se encontró el colaborador.",
      });
    }

    const actual = colaboradorActual.recordset[0];

    const departamentoSolicitado =
      req.body?.id_departamento === undefined ||
      req.body?.id_departamento === null ||
      String(req.body?.id_departamento).trim() === "";

    const esDesactivacionDeRegistroSinDepartamento =
      actual.id_departamento === null &&
      String(actual.estado_colaborador || "").trim().toLowerCase() ===
        "activo" &&
      departamentoSolicitado &&
      String(req.body?.estado_colaborador || "").trim() === "Inactivo";

    const validacion = prepararDatosColaborador(
      req.body,
      esDesactivacionDeRegistroSinDepartamento
    );

    if (validacion.error) {
      return res.status(400).json({
        mensaje: validacion.error,
      });
    }

    const b = validacion.datos;

    // Comprobar el departamento cuando el registro tiene uno asignado.
    if (b.id_departamento !== null) {
      const departamentoExiste = await validarDepartamento(
        pool,
        b.id_departamento
      );

      if (!departamentoExiste) {
        return res.status(400).json({
          mensaje: "El departamento seleccionado no existe.",
        });
      }
    }

    const result = await pool.request()
      .input("id", sql.BigInt, id)
      .input("id_departamento", sql.BigInt, b.id_departamento)
      .input("nombre", sql.NVarChar(100), b.nombre)
      .input("apellidos", sql.NVarChar(150), b.apellidos)
      .input("correo", sql.NVarChar(254), b.correo)
      .input("puesto", sql.NVarChar(100), b.puesto)
      .input(
        "telefono",
        sql.NVarChar(30),
        b.telefono
      )
      .input(
        "estado_colaborador",
        sql.NVarChar(20),
        b.estado_colaborador
      )
      .query(`
        UPDATE dbo.SIS_COLABORADOR
        SET
          id_departamento = @id_departamento,
          nombre = @nombre,
          apellidos = @apellidos,
          correo = @correo,
          puesto = @puesto,
          telefono = @telefono,
          estado_colaborador = @estado_colaborador
        OUTPUT INSERTED.id_colaborador
        WHERE id_colaborador = @id;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({
        mensaje: "No se encontró el colaborador.",
      });
    }

    return res.json({
      mensaje: "Colaborador actualizado.",
      id_colaborador: result.recordset[0].id_colaborador,
    });
  } catch (error) {
    console.error(
      "Error al actualizar colaborador:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible actualizar el colaborador.",
    });
  }
});

module.exports = router;
