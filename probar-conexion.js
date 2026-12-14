const { connectDB } = require("./config/database");

async function probarConexion() {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        @@SERVERNAME AS servidor,
        DB_NAME() AS base_datos,
        GETDATE() AS fecha_servidor
    `);

    console.log("\n--- CONEXIÓN SQL SERVER ---");
    console.log("Servidor:", resultado.recordset[0].servidor);
    console.log("Base de datos:", resultado.recordset[0].base_datos);
    console.log("Fecha del servidor:", resultado.recordset[0].fecha_servidor);
    console.log("Estado: CONEXIÓN EXITOSA");
  } catch (error) {
    console.error("\nERROR DE CONEXIÓN:");
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    const { sql } = require("./config/database");
    await sql.close().catch(() => {});
  }
}

probarConexion();
