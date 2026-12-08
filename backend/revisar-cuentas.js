const { connectDB, sql } = require("./config/database");

async function revisar() {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        u.id_usuario,
        u.nombre_usuario,
        u.estado_usuario,
        u.id_colaborador,
        c.nombre AS nombre_colaborador,
        c.apellidos,
        c.estado_colaborador,
        r.id_rol,
        r.nombre AS rol,
        r.habilitado,
        ur.estado_asignacion
      FROM dbo.SIS_USUARIO u
      LEFT JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      LEFT JOIN dbo.SIS_USUARIO_ROL ur
        ON ur.id_usuario = u.id_usuario
      LEFT JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      ORDER BY u.id_usuario;
    `);

    console.log("CUENTAS Y ROLES REGISTRADOS:");
    console.table(resultado.recordset);

  } catch (error) {
    console.error("ERROR:", error.message);
    process.exitCode = 1;
  } finally {
    await sql.close();
  }
}

revisar();
