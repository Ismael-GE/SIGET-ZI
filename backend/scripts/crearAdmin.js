require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDB, sql } = require("../config/database");

async function crearAdministrador() {
  const password = process.env.ADMIN_INITIAL_PASSWORD;
  const idColaborador = Number(process.env.ADMIN_COLLABORATOR_ID);
  const idRol = Number(process.env.ADMIN_ROLE_ID);
  const nombreUsuario = process.env.ADMIN_USERNAME || "admin";
  if (!password || password.length < 10) throw new Error("Define ADMIN_INITIAL_PASSWORD con al menos 10 caracteres.");
  if (!Number.isSafeInteger(idColaborador) || idColaborador <= 0) throw new Error("Define ADMIN_COLLABORATOR_ID con el ID real de un colaborador activo.");
  if (!Number.isSafeInteger(idRol) || idRol <= 0) throw new Error("Define ADMIN_ROLE_ID con el ID real del rol Administrador.");

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);
  try {
    await transaction.begin();
    const comprobar = await new sql.Request(transaction)
      .input("id_colaborador", sql.BigInt, idColaborador)
      .input("id_rol", sql.BigInt, idRol)
      .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
      .query(`
        SELECT id_colaborador FROM dbo.SIS_COLABORADOR
          WHERE id_colaborador=@id_colaborador AND estado_colaborador=N'Activo';
        SELECT id_rol FROM dbo.SIS_ROL
          WHERE id_rol=@id_rol AND nombre=N'Administrador' AND habilitado=1;
        SELECT id_usuario FROM dbo.SIS_USUARIO WHERE nombre_usuario=@nombre_usuario;
        SELECT id_usuario FROM dbo.SIS_USUARIO WHERE id_colaborador=@id_colaborador;
      `);
    if (comprobar.recordsets[0].length !== 1) throw new Error("No se encontró el colaborador activo indicado.");
    if (comprobar.recordsets[1].length !== 1) throw new Error("El ID indicado no corresponde a un rol Administrador habilitado.");
    if (comprobar.recordsets[2].length) throw new Error("El nombre de usuario ya existe.");
    if (comprobar.recordsets[3].length) throw new Error("El colaborador ya tiene una cuenta de acceso.");

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await new sql.Request(transaction)
      .input("id_colaborador", sql.BigInt, idColaborador)
      .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
      .input("password_hash", sql.NVarChar(255), passwordHash)
      .input("estado_usuario", sql.NVarChar(20), "Activo")
      .query(`INSERT INTO dbo.SIS_USUARIO (id_colaborador,nombre_usuario,password_hash,estado_usuario)
        OUTPUT INSERTED.id_usuario VALUES (@id_colaborador,@nombre_usuario,@password_hash,@estado_usuario);`);
    const idUsuario = created.recordset[0].id_usuario;
    await new sql.Request(transaction).input("id_usuario", sql.BigInt, idUsuario).input("id_rol", sql.BigInt, idRol)
      .query(`INSERT INTO dbo.SIS_USUARIO_ROL (id_usuario,id_rol,fecha_asignacion,estado_asignacion)
        VALUES (@id_usuario,@id_rol,SYSDATETIME(),N'Activo');`);
    await transaction.commit();
    console.log(`Cuenta administradora creada. Usuario: ${nombreUsuario}; ID: ${idUsuario}`);
  } catch (error) {
    try { await transaction.rollback(); } catch {}
    throw error;
  }
}
crearAdministrador().catch((error) => { console.error("No se pudo crear el administrador:", error.message); process.exitCode = 1; });
