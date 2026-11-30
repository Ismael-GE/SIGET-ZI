
require("dotenv").config();

const bcrypt = require("bcryptjs");
const { connectDB, sql } = require("../config/database");

async function crearAdministrador() {
  const password = process.env.ADMIN_INITIAL_PASSWORD;

  if (!password) {
    throw new Error("Falta ADMIN_INITIAL_PASSWORD en el archivo .env");
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const comprobar = await new sql.Request(transaction).query(`
      SELECT id_colaborador
      FROM dbo.SIS_COLABORADOR
      WHERE id_colaborador = 189
        AND estado_colaborador = 'Activo';

      SELECT id_rol
      FROM dbo.SIS_ROL
      WHERE id_rol = 1
        AND nombre = 'Administrador'
        AND habilitado = 1;

      SELECT id_usuario
      FROM dbo.SIS_USUARIO
      WHERE nombre_usuario = 'admin';
    `);

    if (comprobar.recordsets[0].length !== 1) {
      throw new Error("No se encontró el colaborador activo 189.");
    }

    if (comprobar.recordsets[1].length !== 1) {
      throw new Error("No se encontró el rol Administrador.");
    }

    if (comprobar.recordsets[2].length > 0) {
      throw new Error("La cuenta admin ya existe.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const usuarioCreado = await new sql.Request(transaction)
      .input("id_colaborador", sql.BigInt, 189)
      .input("nombre_usuario", sql.NVarChar, "admin")
      .input("password_hash", sql.NVarChar, passwordHash)
      .input("estado_usuario", sql.NVarChar, "Activo")
      .query(`
        INSERT INTO dbo.SIS_USUARIO (
          id_colaborador,
          nombre_usuario,
          password_hash,
          estado_usuario
        )
        OUTPUT INSERTED.id_usuario
        VALUES (
          @id_colaborador,
          @nombre_usuario,
          @password_hash,
          @estado_usuario
        );
      `);

    const idUsuario = usuarioCreado.recordset[0].id_usuario;

    await new sql.Request(transaction)
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("id_rol", sql.BigInt, 1)
      .query(`
        INSERT INTO dbo.SIS_USUARIO_ROL (
          id_usuario,
          id_rol,
          fecha_asignacion,
          estado_asignacion
        )
        VALUES (
          @id_usuario,
          @id_rol,
          SYSDATETIME(),
          'Activo'
        );
      `);

    await transaction.commit();

    console.log("Cuenta administradora creada correctamente.");
    console.log("Usuario: admin");
    console.log("ID de usuario:", idUsuario);
    console.log("Rol: Administrador");

  } catch (error) {
    if (transaction._aborted !== true) {
      await transaction.rollback();
    }
    throw error;
  } finally {
    await pool.close();
  }
}

crearAdministrador().catch((error) => {
  console.error("No se pudo crear la cuenta:", error.message);
  process.exitCode = 1;
});
