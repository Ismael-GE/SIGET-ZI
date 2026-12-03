const { sql } = require("./backend/config/database");

async function comprobar() {
  try {
    await sql.connect();

    const resultado = await sql.query(`
      SELECT
        COLUMNPROPERTY(
          OBJECT_ID('dbo.SIS_INCIDENCIA'),
          'id_incidencia',
          'IsIdentity'
        ) AS es_autoincremental;
    `);

    console.log(resultado.recordset);
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await sql.close();
  }
}

comprobar();
