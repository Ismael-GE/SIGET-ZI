const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT u.id_usuario AS id,u.id_usuario,u.id_colaborador,u.nombre_usuario AS usuario,
        u.estado_usuario AS estado,u.ultimo_acceso,c.nombre,c.apellidos,c.correo,
        d.nombre AS departamento,r.id_rol AS rolId,r.nombre AS rol
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c ON c.id_colaborador=u.id_colaborador
      LEFT JOIN dbo.CAT_DEPARTAMENTO d ON d.id_departamento=c.id_departamento
      LEFT JOIN dbo.SIS_USUARIO_ROL ur ON ur.id_usuario=u.id_usuario AND ur.estado_asignacion=N'Activo'
      LEFT JOIN dbo.SIS_ROL r ON r.id_rol=ur.id_rol AND r.habilitado=1
      ORDER BY c.apellidos,c.nombre;
    `);
    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar usuarios:", error.message);
    return res.status(500).json({ mensaje: "No fue posible consultar los usuarios." });
  }
});

router.post("/", async (req, res) => {
  const b = req.body;
  const idColaborador = Number(b.id_colaborador), idRol = Number(b.id_rol);
  if (!Number.isSafeInteger(idColaborador) || idColaborador <= 0 || !Number.isSafeInteger(idRol) || idRol <= 0 ||
      !b.nombre_usuario?.trim() || !b.contrasena || b.contrasena.length < 10) {
    return res.status(400).json({ mensaje: "Selecciona un colaborador y rol válidos, un usuario y una contraseña de al menos 10 caracteres." });
  }
  try {
    const pool = await connectDB();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      const colaborador = await new sql.Request(transaction).input("id", sql.BigInt, idColaborador)
        .query(`SELECT id_colaborador FROM dbo.SIS_COLABORADOR WHERE id_colaborador=@id AND estado_colaborador=N'Activo';`);
      const rol = await new sql.Request(transaction).input("id", sql.BigInt, idRol)
        .query(`SELECT id_rol FROM dbo.SIS_ROL WHERE id_rol=@id AND habilitado=1;`);
      if (!colaborador.recordset.length || !rol.recordset.length) throw new Error("El colaborador o el rol no están activos.");
      const cuentaExistente = await new sql.Request(transaction).input("id_colaborador", sql.BigInt, idColaborador)
        .query(`SELECT id_usuario FROM dbo.SIS_USUARIO WHERE id_colaborador=@id_colaborador;`);
      if (cuentaExistente.recordset.length) throw new Error("Este colaborador ya tiene una cuenta de acceso.");
      const hash = await bcrypt.hash(b.contrasena, 12);
      const inserted = await new sql.Request(transaction)
        .input("id_colaborador", sql.BigInt, idColaborador)
        .input("nombre_usuario", sql.NVarChar(50), b.nombre_usuario.trim())
        .input("password_hash", sql.NVarChar(255), hash)
        .input("estado_usuario", sql.NVarChar(20), "Activo")
        .query(`INSERT INTO dbo.SIS_USUARIO (id_colaborador,nombre_usuario,password_hash,estado_usuario)
          OUTPUT INSERTED.id_usuario VALUES (@id_colaborador,@nombre_usuario,@password_hash,@estado_usuario);`);
      const idUsuario = inserted.recordset[0].id_usuario;
      await new sql.Request(transaction).input("id_usuario", sql.BigInt, idUsuario).input("id_rol", sql.BigInt, idRol)
        .query(`INSERT INTO dbo.SIS_USUARIO_ROL (id_usuario,id_rol,fecha_asignacion,estado_asignacion)
          VALUES (@id_usuario,@id_rol,SYSDATETIME(),N'Activo');`);
      await transaction.commit();
      return res.status(201).json({ mensaje: "Cuenta creada y rol asignado.", id_usuario: idUsuario });
    } catch (error) { await transaction.rollback(); throw error; }
  } catch (error) {
    if (error.number === 2601 || error.number === 2627) return res.status(409).json({ mensaje: "El colaborador o nombre de usuario ya tiene una cuenta." });
    console.error("Error al crear usuario:", error.message);
    return res.status(500).json({ mensaje: error.message || "No fue posible crear la cuenta." });
  }
});

router.put("/:id", async (req, res) => {
  const id = Number(req.params.id), b = req.body;
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ mensaje: "Identificador no válido." });
  if (!b.estado_usuario && !b.id_rol && !b.contrasena) return res.status(400).json({ mensaje: "No se recibieron cambios." });
  if (b.estado_usuario && !["Activo", "Inactivo"].includes(b.estado_usuario)) return res.status(400).json({ mensaje: "Estado no válido." });
  if (b.contrasena && b.contrasena.length < 10) return res.status(400).json({ mensaje: "La contraseña debe tener al menos 10 caracteres." });
  try {
    const pool = await connectDB();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      if (b.estado_usuario) await new sql.Request(transaction).input("id", sql.BigInt, id).input("estado", sql.NVarChar(20), b.estado_usuario)
        .query(`UPDATE dbo.SIS_USUARIO SET estado_usuario=@estado WHERE id_usuario=@id;`);
      if (b.contrasena) {
        const hash = await bcrypt.hash(b.contrasena, 12);
        await new sql.Request(transaction).input("id", sql.BigInt, id).input("hash", sql.NVarChar(255), hash)
          .query(`UPDATE dbo.SIS_USUARIO SET password_hash=@hash WHERE id_usuario=@id;`);
      }
      if (b.id_rol) {
        const rolId = Number(b.id_rol);
        const rol = await new sql.Request(transaction).input("rol", sql.BigInt, rolId)
          .query(`SELECT id_rol FROM dbo.SIS_ROL WHERE id_rol=@rol AND habilitado=1;`);
        if (!rol.recordset.length) throw new Error("El rol seleccionado no está habilitado.");
        await new sql.Request(transaction).input("id", sql.BigInt, id)
          .query(`UPDATE dbo.SIS_USUARIO_ROL SET estado_asignacion=N'Inactivo',fecha_finalizacion=SYSDATETIME()
            WHERE id_usuario=@id AND estado_asignacion=N'Activo';`);
        await new sql.Request(transaction).input("id", sql.BigInt, id).input("rol", sql.BigInt, rolId)
          .query(`INSERT INTO dbo.SIS_USUARIO_ROL (id_usuario,id_rol,fecha_asignacion,estado_asignacion)
            VALUES (@id,@rol,SYSDATETIME(),N'Activo');`);
      }
      const exists = await new sql.Request(transaction).input("id", sql.BigInt, id)
        .query(`SELECT id_usuario FROM dbo.SIS_USUARIO WHERE id_usuario=@id;`);
      if (!exists.recordset.length) throw new Error("No se encontró la cuenta.");
      await transaction.commit();
      return res.json({ mensaje: "Cuenta actualizada." });
    } catch (error) { await transaction.rollback(); throw error; }
  } catch (error) {
    console.error("Error al actualizar usuario:", error.message);
    return res.status(500).json({ mensaje: error.message || "No fue posible actualizar la cuenta." });
  }
});
module.exports = router;
