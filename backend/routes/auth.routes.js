const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connectDB, sql } = require("../config/database");
const { firmarToken, requireAuth } = require("../middleware/auth.middleware");

router.post("/login", async (req, res) => {
  try {
    const nombreUsuario = String(req.body.nombre_usuario || "").trim();
    const contrasena = String(req.body.contrasena || "");
    if (!nombreUsuario || !contrasena) {
      return res.status(400).json({ mensaje: "Ingresa tu usuario y contraseña." });
    }

    const pool = await connectDB();
    const consulta = await pool.request()
      .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
      .query(`
        SELECT TOP (1)
          u.id_usuario, u.id_colaborador, u.nombre_usuario, u.password_hash,
          u.estado_usuario, c.nombre, c.apellidos
        FROM dbo.SIS_USUARIO u
        INNER JOIN dbo.SIS_COLABORADOR c ON c.id_colaborador = u.id_colaborador
        WHERE u.nombre_usuario = @nombre_usuario
          AND u.estado_usuario = N'Activo'
          AND c.estado_colaborador = N'Activo';
      `);

    if (!consulta.recordset.length || !(await bcrypt.compare(contrasena, consulta.recordset[0].password_hash))) {
      return res.status(401).json({ mensaje: "Usuario o contraseña incorrectos." });
    }

    const usuario = consulta.recordset[0];
    const roles = await pool.request()
      .input("id_usuario", sql.BigInt, usuario.id_usuario)
      .query(`
        SELECT r.id_rol, r.nombre
        FROM dbo.SIS_USUARIO_ROL ur
        INNER JOIN dbo.SIS_ROL r ON r.id_rol = ur.id_rol
        WHERE ur.id_usuario = @id_usuario AND ur.estado_asignacion = N'Activo'
          AND (ur.fecha_finalizacion IS NULL OR ur.fecha_finalizacion > SYSDATETIME())
          AND r.habilitado = 1;
      `);

    if (!roles.recordset.length) {
      return res.status(403).json({ mensaje: "La cuenta no tiene un rol activo asignado." });
    }

    const permisos = await pool.request()
      .input("id_usuario", sql.BigInt, usuario.id_usuario)
      .query(`
        SELECT DISTINCT p.id_permiso, p.codigo, p.nombre, p.modulo
        FROM dbo.SIS_USUARIO_ROL ur
        INNER JOIN dbo.SIS_ROL r ON r.id_rol = ur.id_rol AND r.habilitado = 1
        INNER JOIN dbo.SIS_ROL_PERMISO rp ON rp.id_rol = r.id_rol AND rp.autorizado = 1
        INNER JOIN dbo.SIS_PERMISO p ON p.id_permiso = rp.id_permiso AND p.habilitado = 1
        WHERE ur.id_usuario = @id_usuario AND ur.estado_asignacion = N'Activo'
          AND (ur.fecha_finalizacion IS NULL OR ur.fecha_finalizacion > SYSDATETIME());
      `);

    await pool.request().input("id_usuario", sql.BigInt, usuario.id_usuario)
      .query(`UPDATE dbo.SIS_USUARIO SET ultimo_acceso = SYSDATETIME() WHERE id_usuario = @id_usuario;`);

    const token = firmarToken(usuario);
    return res.json({
      mensaje: "Inicio de sesión correcto.", token,
      usuario: {
        id_usuario: usuario.id_usuario,
        id_colaborador: usuario.id_colaborador,
        nombre_usuario: usuario.nombre_usuario,
        nombre: usuario.nombre,
        apellidos: usuario.apellidos,
        rol: roles.recordset[0].nombre,
        roles: roles.recordset,
        permisos: permisos.recordset
      }
    });
  } catch (error) {
    console.error("Error al iniciar sesión:", error.message);
    return res.status(500).json({ mensaje: "Error al validar el inicio de sesión." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const pool = await connectDB();
    const resultado = await pool.request().input("id_usuario", sql.BigInt, req.usuario.id_usuario)
      .query(`
        SELECT u.id_usuario,u.id_colaborador,u.nombre_usuario,u.estado_usuario,c.nombre,c.apellidos
        FROM dbo.SIS_USUARIO u INNER JOIN dbo.SIS_COLABORADOR c ON c.id_colaborador=u.id_colaborador
        WHERE u.id_usuario=@id_usuario AND u.estado_usuario=N'Activo' AND c.estado_colaborador=N'Activo';
      `);
    if (!resultado.recordset.length) return res.status(401).json({ mensaje: "La cuenta ya no está activa." });
    const roles = await pool.request().input("id_usuario", sql.BigInt, req.usuario.id_usuario)
      .query(`SELECT r.id_rol,r.nombre FROM dbo.SIS_USUARIO_ROL ur INNER JOIN dbo.SIS_ROL r ON r.id_rol=ur.id_rol
        WHERE ur.id_usuario=@id_usuario AND ur.estado_asignacion=N'Activo' AND r.habilitado=1
          AND (ur.fecha_finalizacion IS NULL OR ur.fecha_finalizacion>SYSDATETIME());`);
    const permisos = await pool.request().input("id_usuario", sql.BigInt, req.usuario.id_usuario)
      .query(`SELECT DISTINCT p.id_permiso,p.codigo,p.nombre,p.modulo FROM dbo.SIS_USUARIO_ROL ur
        INNER JOIN dbo.SIS_ROL r ON r.id_rol=ur.id_rol AND r.habilitado=1
        INNER JOIN dbo.SIS_ROL_PERMISO rp ON rp.id_rol=r.id_rol AND rp.autorizado=1
        INNER JOIN dbo.SIS_PERMISO p ON p.id_permiso=rp.id_permiso AND p.habilitado=1
        WHERE ur.id_usuario=@id_usuario AND ur.estado_asignacion=N'Activo'
          AND (ur.fecha_finalizacion IS NULL OR ur.fecha_finalizacion>SYSDATETIME());`);
    return res.json({ usuario: { ...resultado.recordset[0], roles: roles.recordset, permisos: permisos.recordset } });
  } catch (error) {
    console.error("Error al validar la sesión:", error.message);
    return res.status(500).json({ mensaje: "No fue posible validar la sesión." });
  }
});

module.exports = router;
