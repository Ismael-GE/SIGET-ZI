const { connectDB, sql } = require("./config/database");

async function probar() {
  try {
    const pool = await connectDB();

    const resultado = await pool.request().query(`
      SELECT
        COUNT_BIG(*) AS TotalInstalaciones,
        COUNT_BIG(clave_protegida) AS ClavesProtegidas
      FROM dbo.SIS_INSTALACION_SOFTWARE;
    `);

    console.log("RESULTADO:", resultado.recordset[0]);

  } catch (error) {
    console.error("ERROR:", error.message);
    process.exitCode = 1;
  } finally {
    await sql.close();
  }
}

probar();
