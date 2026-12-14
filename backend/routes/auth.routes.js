
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();

const { connectDB, sql } = require("../config/database");
const {
  firmarToken,
  requireAuth,
} = require("../middleware/auth.middleware");

// ======================================================
// REGISTRAR EVENTOS DE AUTENTICACIÓN
// ======================================================

async function registrarEventoAutenticacion(
  pool,
  req,
  {
    idUsuario = null,
    accion,
    descripcion,
    resultado,
  }
) {
  try {
    await pool
      .request()
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("modulo", sql.NVarChar(80), "Autenticación")
      .input("accion", sql.NVarChar(100), accion)
      .input("tabla", sql.NVarChar(128), "SIS_USUARIO")
      .input("id", sql.BigInt, idUsuario)
      .input(
        "descripcion",
        sql.NVarChar(1000),
        String(descripcion || "").slice(0, 1000)
      )
      .input("resultado", sql.NVarChar(30), resultado)
      .input("ip", sql.VarChar(45), req.ip || null)
      .query(`
        INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD
        (
          id_usuario,
          fecha_hora,
          modulo,
          accion,
          tabla_afectada,
          id_registro_afectado,
          descripcion,
          resultado,
          direccion_ip
        )
        VALUES
        (
          @id_usuario,
          SYSDATETIME(),
          @modulo,
          @accion,
          @tabla,
          @id,
          @descripcion,
          @resultado,
          @ip
        );
      `);
  } catch (error) {
    console.error(
      "No fue posible registrar el evento de autenticación:",
      error.message
    );
  }
}

// ======================================================
// REGISTRAR RECHAZOS DE RECUPERACIÓN DE SESIÓN
// ======================================================

function registrarRechazoRecuperacionSesion(req, res, next) {
  res.on("finish", async () => {
    if (res.statusCode < 400) {
      return;
    }

    try {
      const pool = await connectDB();

      let accion = "Recuperación de sesión rechazada";
      let descripcion =
        "No fue posible validar la sesión del usuario.";

      if (res.statusCode === 401) {
        accion = "Acceso a sesión no autorizado";
        descripcion =
          "Se rechazó la recuperación de sesión por falta de autenticación o cuenta inactiva.";
      } else if (res.statusCode === 403) {
        accion = "Recuperación de sesión rechazada";
        descripcion =
          "Se rechazó la recuperación de sesión porque la cuenta no tiene un rol activo.";
      } else if (res.statusCode >= 500) {
        accion = "Error al recuperar sesión";
        descripcion =
          "Ocurrió un error interno al validar la sesión.";
      }

      await registrarEventoAutenticacion(pool, req, {
        idUsuario: req.usuario?.id_usuario ?? null,
        accion,
        descripcion,
        resultado: "Error",
      });
    } catch (error) {
      console.error(
        "No fue posible auditar el rechazo de sesión:",
        error.message
      );
    }
  });

  next();
}

// ======================================================
// CONSULTAR ROLES ACTIVOS
// ======================================================

async function obtenerRoles(pool, idUsuario) {
  const resultado = await pool
    .request()
    .input("id_usuario", sql.BigInt, idUsuario)
    .query(`
      SELECT
        r.id_rol,
        r.nombre
      FROM dbo.SIS_USUARIO_ROL ur
      INNER JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      WHERE ur.id_usuario = @id_usuario
        AND ur.estado_asignacion = N'Activo'
        AND (
          ur.fecha_finalizacion IS NULL
          OR ur.fecha_finalizacion > SYSDATETIME()
        )
        AND r.habilitado = 1;
    `);

  return resultado.recordset;
}

// ======================================================
// CONSULTAR PERMISOS EFECTIVOS
// ======================================================

async function obtenerPermisosEfectivos(pool, idUsuario) {
  const resultado = await pool
    .request()
    .input("id_usuario", sql.BigInt, idUsuario)
    .query(`
      SELECT
        p.id_permiso,
        p.codigo,
        p.nombre,
        p.modulo
      FROM dbo.SIS_PERMISO p
      OUTER APPLY (
        SELECT TOP (1)
          CAST(up.autorizado AS INT) AS autorizado
        FROM dbo.SIS_USUARIO_PERMISO up
        WHERE up.id_usuario = @id_usuario
          AND up.id_permiso = p.id_permiso
        ORDER BY
          up.fecha_asignacion DESC,
          up.id_usuario_permiso DESC
      ) individual
      WHERE p.habilitado = 1
        AND (
          EXISTS (
            SELECT 1
            FROM dbo.SIS_USUARIO_ROL ur
            INNER JOIN dbo.SIS_ROL r
              ON r.id_rol = ur.id_rol
            WHERE ur.id_usuario = @id_usuario
              AND ur.estado_asignacion = N'Activo'
              AND (
                ur.fecha_finalizacion IS NULL
                OR ur.fecha_finalizacion > SYSDATETIME()
              )
              AND r.habilitado = 1
              AND r.nombre = N'Administrador'
          )
          OR
          (
            individual.autorizado IS NOT NULL
            AND individual.autorizado = 1
          )
          OR
          (
            individual.autorizado IS NULL
            AND EXISTS (
              SELECT 1
              FROM dbo.SIS_USUARIO_ROL ur
              INNER JOIN dbo.SIS_ROL r
                ON r.id_rol = ur.id_rol
              INNER JOIN dbo.SIS_ROL_PERMISO rp
                ON rp.id_rol = r.id_rol
              WHERE ur.id_usuario = @id_usuario
                AND ur.estado_asignacion = N'Activo'
                AND (
                  ur.fecha_finalizacion IS NULL
                  OR ur.fecha_finalizacion > SYSDATETIME()
                )
                AND r.habilitado = 1
                AND rp.id_permiso = p.id_permiso
                AND rp.autorizado = 1
            )
          )
        )
      ORDER BY p.modulo, p.nombre;
    `);

  return resultado.recordset;
}

// ======================================================
// INICIO DE SESIÓN
// ======================================================

router.post("/login", async (req, res) => {
  let pool;

  try {
    const cuerpo = req.body || {};

    const nombreUsuario = String(
      cuerpo.nombre_usuario || ""
    ).trim();

    const contrasena = String(
      cuerpo.contrasena || ""
    );

    pool = await connectDB();

    // Registrar intentos con campos vacíos.

    if (!nombreUsuario || !contrasena) {
      await registrarEventoAutenticacion(pool, req, {
        idUsuario: null,
        accion: "Intento de inicio de sesión incompleto",
        descripcion:
          "Se recibió un intento de inicio de sesión sin usuario o contraseña.",
        resultado: "Error",
      });

      return res.status(400).json({
        mensaje: "Ingresa tu usuario y contraseña.",
      });
    }

    const consulta = await pool
      .request()
      .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
      .query(`
        SELECT TOP (1)
          u.id_usuario,
          u.id_colaborador,
          u.nombre_usuario,
          u.password_hash,
          u.estado_usuario,
          c.nombre,
          c.apellidos
        FROM dbo.SIS_USUARIO u
        INNER JOIN dbo.SIS_COLABORADOR c
          ON c.id_colaborador = u.id_colaborador
        WHERE u.nombre_usuario = @nombre_usuario
          AND u.estado_usuario = N'Activo'
          AND c.estado_colaborador = N'Activo';
      `);

    const usuario = consulta.recordset[0];

    if (
      !usuario ||
      !(await bcrypt.compare(contrasena, usuario.password_hash))
    ) {
      await registrarEventoAutenticacion(pool, req, {
        idUsuario: usuario?.id_usuario ?? null,
        accion: "Intento de inicio de sesión",
        descripcion: "Intento de inicio de sesión no válido.",
        resultado: "Error",
      });

      return res.status(401).json({
        mensaje: "Usuario o contraseña incorrectos.",
      });
    }

    const roles = await obtenerRoles(
      pool,
      usuario.id_usuario
    );

    if (!roles.length) {
      await registrarEventoAutenticacion(pool, req, {
        idUsuario: usuario.id_usuario,
        accion: "Inicio de sesión rechazado",
        descripcion:
          "La cuenta no tiene un rol activo asignado.",
        resultado: "Error",
      });

      return res.status(403).json({
        mensaje: "La cuenta no tiene un rol activo asignado.",
      });
    }

    const permisos = await obtenerPermisosEfectivos(
      pool,
      usuario.id_usuario
    );

    await pool
      .request()
      .input("id_usuario", sql.BigInt, usuario.id_usuario)
      .query(`
        UPDATE dbo.SIS_USUARIO
        SET ultimo_acceso = SYSDATETIME()
        WHERE id_usuario = @id_usuario;
      `);

    const token = firmarToken(usuario);

    await registrarEventoAutenticacion(pool, req, {
      idUsuario: usuario.id_usuario,
      accion: "Inicio de sesión",
      descripcion: "Inicio de sesión correcto.",
      resultado: "Correcto",
    });

    return res.json({
      mensaje: "Inicio de sesión correcto.",
      token,
      usuario: {
        id_usuario: usuario.id_usuario,
        id_colaborador: usuario.id_colaborador,
        nombre_usuario: usuario.nombre_usuario,
        nombre: usuario.nombre,
        apellidos: usuario.apellidos,
        rol: roles[0].nombre,
        roles,
        permisos,
      },
    });
  } catch (error) {
    console.error(
      "Error al iniciar sesión:",
      error.message
    );

    if (pool) {
      await registrarEventoAutenticacion(pool, req, {
        idUsuario: null,
        accion: "Error durante el inicio de sesión",
        descripcion:
          "Ocurrió un error interno al procesar el inicio de sesión.",
        resultado: "Error",
      });
    }

    return res.status(500).json({
      mensaje: "Error al validar el inicio de sesión.",
    });
  }
});

// ======================================================
// RECUPERAR SESIÓN Y PERMISOS ACTUALES
// ======================================================

router.get(
  "/me",
  registrarRechazoRecuperacionSesion,
  requireAuth,
  async (req, res) => {
    try {
      const pool = await connectDB();

      const resultado = await pool
        .request()
        .input("id_usuario", sql.BigInt, req.usuario.id_usuario)
        .query(`
          SELECT
            u.id_usuario,
            u.id_colaborador,
            u.nombre_usuario,
            u.estado_usuario,
            c.nombre,
            c.apellidos
          FROM dbo.SIS_USUARIO u
          INNER JOIN dbo.SIS_COLABORADOR c
            ON c.id_colaborador = u.id_colaborador
          WHERE u.id_usuario = @id_usuario
            AND u.estado_usuario = N'Activo'
            AND c.estado_colaborador = N'Activo';
        `);

      if (!resultado.recordset.length) {
        return res.status(401).json({
          mensaje: "La cuenta ya no está activa.",
        });
      }

      const usuario = resultado.recordset[0];

      const roles = await obtenerRoles(
        pool,
        req.usuario.id_usuario
      );

      if (!roles.length) {
        return res.status(403).json({
          mensaje: "La cuenta no tiene un rol activo asignado.",
        });
      }

      const permisos = await obtenerPermisosEfectivos(
        pool,
        req.usuario.id_usuario
      );

      return res.json({
        usuario: {
          ...usuario,
          rol: roles[0].nombre,
          roles,
          permisos,
        },
      });
    } catch (error) {
      console.error(
        "Error al validar la sesión:",
        error.message
      );

      return res.status(500).json({
        mensaje: "No fue posible validar la sesión.",
      });
    }
  }
);

module.exports = router;
