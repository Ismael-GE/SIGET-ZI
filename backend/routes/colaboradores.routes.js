
const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

// Consultar colaboradores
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
    console.error("Error al consultar colaboradores:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible consultar los colaboradores."
    });
  }
});

// Registrar colaborador
router.post("/", async (req, res) => {
  try {
    const b = req.body;

    if (
      !b.nombre?.trim() ||
      !b.apellidos?.trim() ||
      !b.estado_colaborador
    ) {
      return res.status(400).json({
        mensaje: "Nombre, apellidos y estado son obligatorios."
      });
    }

    const pool = await connectDB();

    const result = await pool.request()
      .input("id_departamento", sql.BigInt, b.id_departamento ? Number(b.id_departamento) : null)
      .input("nombre", sql.NVarChar(100), b.nombre.trim())
      .input("apellidos", sql.NVarChar(150), b.apellidos.trim())
      .input("correo", sql.NVarChar(254), b.correo?.trim() || null)
      .input("puesto", sql.NVarChar(100), b.puesto?.trim() || null)
      .input("telefono", sql.NVarChar(30), b.telefono?.trim() || null)
      .input("estado_colaborador", sql.NVarChar(20), b.estado_colaborador)
      .query(`
        INSERT INTO dbo.SIS_COLABORADOR
          (id_departamento, nombre, apellidos, correo, puesto, telefono, estado_colaborador)
        OUTPUT INSERTED.id_colaborador
        VALUES
          (@id_departamento, @nombre, @apellidos, @correo, @puesto, @telefono, @estado_colaborador);
      `);

    return res.status(201).json({
      mensaje: "Colaborador registrado.",
      id_colaborador: result.recordset[0].id_colaborador
    });
  } catch (error) {
    console.error("Error al registrar colaborador:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible registrar el colaborador."
    });
  }
});

// Actualizar colaborador
router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        mensaje: "Identificador no válido."
      });
    }

    if (
      !b.nombre?.trim() ||
      !b.apellidos?.trim() ||
      !b.estado_colaborador
    ) {
      return res.status(400).json({
        mensaje: "Nombre, apellidos y estado son obligatorios."
      });
    }

    const pool = await connectDB();

    const result = await pool.request()
      .input("id", sql.BigInt, id)
      .input("id_departamento", sql.BigInt, b.id_departamento ? Number(b.id_departamento) : null)
      .input("nombre", sql.NVarChar(100), b.nombre.trim())
      .input("apellidos", sql.NVarChar(150), b.apellidos.trim())
      .input("correo", sql.NVarChar(254), b.correo?.trim() || null)
      .input("puesto", sql.NVarChar(100), b.puesto?.trim() || null)
      .input("telefono", sql.NVarChar(30), b.telefono?.trim() || null)
      .input("estado_colaborador", sql.NVarChar(20), b.estado_colaborador)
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
        WHERE id_colaborador = @id;

        SELECT @@ROWCOUNT AS filas;
      `);

    if (!result.recordset[0].filas) {
      return res.status(404).json({
        mensaje: "No se encontró el colaborador."
      });
    }

    return res.json({
      mensaje: "Colaborador actualizado."
    });
  } catch (error) {
    console.error("Error al actualizar colaborador:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible actualizar el colaborador."
    });
  }
});

module.exports = router;
