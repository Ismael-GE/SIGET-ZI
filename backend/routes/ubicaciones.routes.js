const express = require("express");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT u.id_ubicacion AS id,u.id_ubicacion,u.id_sede,s.nombre AS sede,u.nombre,
        u.edificio,u.piso,u.zona,u.oficina,u.referencia,u.habilitado
      FROM dbo.CAT_UBICACION u INNER JOIN dbo.CAT_SEDE s ON s.id_sede=u.id_sede
      ORDER BY s.nombre,u.nombre;
    `);
    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar ubicaciones:", error.message);
    return res.status(500).json({ mensaje: "No fue posible consultar las ubicaciones." });
  }
});

router.post("/", async (req, res) => {
  try {
    const b=req.body, idSede=Number(b.id_sede);
    if (!Number.isSafeInteger(idSede)||idSede<=0||!b.nombre?.trim()) return res.status(400).json({mensaje:"Sede y nombre de ubicación son obligatorios."});
    const pool=await connectDB();
    const result=await pool.request().input("id_sede",sql.BigInt,idSede).input("nombre",sql.NVarChar(100),b.nombre.trim())
      .input("edificio",sql.NVarChar(100),b.edificio||null).input("piso",sql.NVarChar(30),b.piso||null)
      .input("zona",sql.NVarChar(100),b.zona||null).input("oficina",sql.NVarChar(50),b.oficina||null)
      .input("referencia",sql.NVarChar(250),b.referencia||null)
      .query(`INSERT INTO dbo.CAT_UBICACION (id_sede,nombre,edificio,piso,zona,oficina,referencia,habilitado)
        OUTPUT INSERTED.id_ubicacion VALUES (@id_sede,@nombre,@edificio,@piso,@zona,@oficina,@referencia,1);`);
    return res.status(201).json({mensaje:"Ubicación registrada.",id_ubicacion:result.recordset[0].id_ubicacion});
  } catch(error){
    if(error.number===2601||error.number===2627)return res.status(409).json({mensaje:"Ya existe una ubicación con ese nombre en la sede."});
    console.error("Error al registrar ubicación:",error.message);return res.status(500).json({mensaje:"No fue posible registrar la ubicación."});
  }
});


router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const b = req.body;
    const idSede = Number(b.id_sede);
    const nombre = b.nombre?.trim();

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ mensaje: "Identificador no válido." });
    }

    if (!Number.isSafeInteger(idSede) || idSede <= 0 || !nombre) {
      return res.status(400).json({
        mensaje: "Sede y nombre de ubicación son obligatorios."
      });
    }

    const pool = await connectDB();

    const result = await pool.request()
      .input("id", sql.BigInt, id)
      .input("id_sede", sql.BigInt, idSede)
      .input("nombre", sql.NVarChar(100), nombre)
      .input("edificio", sql.NVarChar(100), b.edificio || null)
      .input("piso", sql.NVarChar(30), b.piso || null)
      .input("zona", sql.NVarChar(100), b.zona || null)
      .input("oficina", sql.NVarChar(50), b.oficina || null)
      .input("referencia", sql.NVarChar(250), b.referencia || null)
      .input("habilitado", sql.Bit,
        b.habilitado === false || b.habilitado === 0 ? 0 : 1)
      .query(`
        UPDATE dbo.CAT_UBICACION
        SET id_sede = @id_sede,
            nombre = @nombre,
            edificio = @edificio,
            piso = @piso,
            zona = @zona,
            oficina = @oficina,
            referencia = @referencia,
            habilitado = @habilitado
        WHERE id_ubicacion = @id;

        SELECT @@ROWCOUNT AS filas;
      `);

    if (!result.recordset[0].filas) {
      return res.status(404).json({ mensaje: "No se encontró la ubicación." });
    }

    return res.json({ mensaje: "Ubicación actualizada." });

  } catch (error) {
    console.error("Error al actualizar ubicación:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible actualizar la ubicación."
    });
  }
});


router.patch("/:id/estado", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const habilitado = req.body.habilitado;

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ mensaje: "Identificador no válido." });
    }

    if (typeof habilitado !== "boolean") {
      return res.status(400).json({
        mensaje: "El estado debe ser true o false."
      });
    }

    const pool = await connectDB();

    const result = await pool.request()
      .input("id", sql.BigInt, id)
      .input("habilitado", sql.Bit, habilitado)
      .query(`
        UPDATE dbo.CAT_UBICACION
        SET habilitado = @habilitado
        WHERE id_ubicacion = @id;

        SELECT @@ROWCOUNT AS filas;
      `);

    if (!result.recordset[0].filas) {
      return res.status(404).json({
        mensaje: "No se encontró la ubicación."
      });
    }

    return res.json({ mensaje: "Estado actualizado." });

  } catch (error) {
    console.error("Error al cambiar estado de ubicación:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible cambiar el estado."
    });
  }
});

module.exports=router;
