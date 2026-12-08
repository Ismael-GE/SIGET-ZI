const { connectDB, sql } = require("./config/database");

async function probar() {
  try {
    await connectDB();

    const resultado = await sql.query(`
      SELECT
        c.name AS columna,
        OBJECT_NAME(fkc.referenced_object_id) AS tabla_referenciada,
        COL_NAME(
          fkc.referenced_object_id,
          fkc.referenced_column_id
        ) AS columna_referenciada
      FROM sys.foreign_key_columns fkc
      INNER JOIN sys.foreign_keys fk
        ON fkc.constraint_object_id = fk.object_id
      INNER JOIN sys.columns c
        ON c.object_id = fkc.parent_object_id
        AND c.column_id = fkc.parent_column_id
      WHERE fkc.parent_object_id =
        OBJECT_ID('dbo.SIS_INCIDENCIA');
    `);

    console.log("Relaciones de SIS_INCIDENCIA:");
    console.table(resultado.recordset);

  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await sql.close();
  }
}

probar();
