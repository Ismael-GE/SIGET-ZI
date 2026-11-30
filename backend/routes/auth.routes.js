
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();

const { connectDB, sql } = require("../config/database");

// INICIAR SESIÓN
router.post("/login", async (req, res) => {
    try {
        const { nombre_usuario, contrasena } = req.body;

        if (!nombre_usuario || !contrasena) {
            return res.status(400).json({
                mensaje: "Ingresa tu usuario y contraseña."
            });
        }

        const pool = await connectDB();

        const resultado = await pool.request()
            .input("nombre_usuario", sql.NVarChar, nombre_usuario.trim())
            .query(`
                SELECT
                    u.id_usuario,
                    u.id_colaborador,
                    u.nombre_usuario,
                    u.password_hash,
                    u.estado_usuario,
                    c.nombre,
                    c.apellidos,
                    r.id_rol,
                    r.nombre AS nombre_rol
                FROM dbo.SIS_USUARIO u
                INNER JOIN dbo.SIS_COLABORADOR c
                    ON c.id_colaborador = u.id_colaborador
                INNER JOIN dbo.SIS_USUARIO_ROL ur
                    ON ur.id_usuario = u.id_usuario
                INNER JOIN dbo.SIS_ROL r
                    ON r.id_rol = ur.id_rol
                WHERE u.nombre_usuario = @nombre_usuario
                    AND u.estado_usuario = 'Activo'
                    AND ur.estado_asignacion = 'Activo'
                    AND r.habilitado = 1;
            `);

        if (resultado.recordset.length === 0) {
            return res.status(401).json({
                mensaje: "Usuario o contraseña incorrectos."
            });
        }

        const usuario = resultado.recordset[0];

        const contrasenaValida = await bcrypt.compare(
            contrasena,
            usuario.password_hash
        );

        if (!contrasenaValida) {
            return res.status(401).json({
                mensaje: "Usuario o contraseña incorrectos."
            });
        }

        await pool.request()
            .input("id_usuario", sql.BigInt, usuario.id_usuario)
            .query(`
                UPDATE dbo.SIS_USUARIO
                SET ultimo_acceso = SYSDATETIME()
                WHERE id_usuario = @id_usuario;
            `);

        return res.json({
            mensaje: "Inicio de sesión correcto.",
            usuario: {
                id_usuario: usuario.id_usuario,
                id_colaborador: usuario.id_colaborador,
                nombre_usuario: usuario.nombre_usuario,
                nombre: usuario.nombre,
                apellidos: usuario.apellidos,
                rol: usuario.nombre_rol
            }
        });

    } catch (error) {
        console.error("Error al iniciar sesión:", error.message);

        return res.status(500).json({
            mensaje: "Error al validar el inicio de sesión."
        });
    }
});

module.exports = router;
