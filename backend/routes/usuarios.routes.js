
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

const CODIGO_PERMISO_CLAVES = "INSTALACIONES_SOFTWARE_VER_CLAVES";

// Comprueba directamente en SQL Server si el usuario es administrador.
async function esAdministrador(request, idUsuario) {
  const resultado = await request
    .input("id_admin", sql.BigInt, idUsuario)
    .query(`
      SELECT CASE WHEN EXISTS (
        SELECT 1
        FROM dbo.SIS_USUARIO u
        INNER JOIN dbo.SIS_COLABORADOR c
          ON c.id_colaborador = u.id_colaborador
        INNER JOIN dbo.SIS_USUARIO_ROL ur
          ON ur.id_usuario = u.id_usuario
        INNER JOIN dbo.SIS_ROL r
          ON r.id_rol = ur.id_rol
        WHERE u.id_usuario = @id_admin
          AND u.estado_usuario = N'Activo'
          AND c.estado_colaborador = N'Activo'
          AND ur.estado_asignacion = N'Activo'
          AND (ur.fecha_finalizacion IS NULL
               OR ur.fecha_finalizacion > SYSDATETIME())
          AND r.nombre = N'Administrador'
          AND r.habilitado = 1
      ) THEN 1 ELSE 0 END AS es_administrador;
    `);

  return resultado.recordset[0]?.es_administrador === 1;
}

// Guarda o actualiza el permiso individual de un usuario.
async function guardarPermisoClaves(
  transaction,
  idUsuario,
  autorizado,
  idAsignador
) {
  const permiso = await new sql.Request(transaction)
    .input("codigo", sql.NVarChar(100), CODIGO_PERMISO_CLAVES)
    .query(`
      SELECT id_permiso
      FROM dbo.SIS_PERMISO
      WHERE codigo = @codigo AND habilitado = 1;
    `);

  if (!permiso.recordset.length) {
    throw new Error("No se encontró el permiso para visualizar claves.");
  }

  const idPermiso = permiso.recordset[0].id_permiso;

  const actualizado = await new sql.Request(transaction)
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("id_permiso", sql.BigInt, idPermiso)
    .input("autorizado", sql.Bit, autorizado)
    .input("asignador", sql.BigInt, idAsignador)
    .query(`
      UPDATE dbo.SIS_USUARIO_PERMISO
      SET autorizado = @autorizado,
          id_usuario_asignador = @asignador,
          fecha_asignacion = SYSDATETIME()
      WHERE id_usuario = @id_usuario
        AND id_permiso = @id_permiso;
    `);

  if (actualizado.rowsAffected[0] === 0) {
    await new sql.Request(transaction)
      .input("id_usuario", sql.BigInt, idUsuario)
      .input("id_permiso", sql.BigInt, idPermiso)
      .input("autorizado", sql.Bit, autorizado)
      .input("asignador", sql.BigInt, idAsignador)
      .query(`
        INSERT INTO dbo.SIS_USUARIO_PERMISO
          (id_usuario, id_permiso, autorizado, id_usuario_asignador)
        VALUES
          (@id_usuario, @id_permiso, @autorizado, @asignador);
      `);
  }
}

router.get("/", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        u.id_usuario AS id,
        u.id_usuario,
        u.id_colaborador,
        u.nombre_usuario AS usuario,
        u.estado_usuario AS estado,
        u.ultimo_acceso,
        c.nombre,
        c.apellidos,
        c.correo,
        d.nombre AS departamento,
        r.id_rol AS rolId,
        r.nombre AS rol,
        CAST(
          CASE
            WHEN EXISTS (
              SELECT 1
              FROM dbo.SIS_USUARIO_ROL ur2
              INNER JOIN dbo.SIS_ROL r2
                ON r2.id_rol = ur2.id_rol
              WHERE ur2.id_usuario = u.id_usuario
                AND ur2.estado_asignacion = N'Activo'
                AND (ur2.fecha_finalizacion IS NULL
                     OR ur2.fecha_finalizacion > SYSDATETIME())
                AND r2.nombre = N'Administrador'
                AND r2.habilitado = 1
            ) THEN 1
            ELSE ISNULL(up.autorizado, 0)
          END AS BIT
        ) AS ver_claves_licencia
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      LEFT JOIN dbo.CAT_DEPARTAMENTO d
        ON d.id_departamento = c.id_departamento
      LEFT JOIN dbo.SIS_USUARIO_ROL ur
        ON ur.id_usuario = u.id_usuario
        AND ur.estado_asignacion = N'Activo'
      LEFT JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
        AND r.habilitado = 1
      LEFT JOIN dbo.SIS_PERMISO p
        ON p.codigo = N'${CODIGO_PERMISO_CLAVES}'
        AND p.habilitado = 1
      LEFT JOIN dbo.SIS_USUARIO_PERMISO up
        ON up.id_usuario = u.id_usuario
        AND up.id_permiso = p.id_permiso
      ORDER BY c.apellidos, c.nombre;
    `);

    return res.json(result.recordset);
  } catch (error) {
    console.error("Error al consultar usuarios:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible consultar los usuarios."
    });
  }
});

router.post("/", async (req, res) => {
  const b = req.body;
  const idColaborador = Number(b.id_colaborador);
  const idRol = Number(b.id_rol);
  const incluyePermiso = Object.prototype.hasOwnProperty.call(
    b,
    "ver_claves_licencia"
  );

  if (
    !Number.isSafeInteger(idColaborador) ||
    idColaborador <= 0 ||
    !Number.isSafeInteger(idRol) ||
    idRol <= 0 ||
    !b.nombre_usuario?.trim() ||
    !b.contrasena ||
    b.contrasena.length < 10
  ) {
    return res.status(400).json({
      mensaje: "Selecciona un colaborador y rol válidos, un usuario y una contraseña de al menos 10 caracteres."
    });
  }

  if (
    incluyePermiso &&
    typeof b.ver_claves_licencia !== "boolean"
  ) {
    return res.status(400).json({
      mensaje: "El permiso de visualización de claves no es válido."
    });
  }

  try {
    const pool = await connectDB();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      if (incluyePermiso) {
        const admin = await esAdministrador(
          new sql.Request(transaction),
          req.usuario.id_usuario
        );

        if (!admin) {
          throw new Error("Solo un administrador puede asignar este permiso.");
        }
      }

      const colaborador = await new sql.Request(transaction)
        .input("id", sql.BigInt, idColaborador)
        .query(`
          SELECT id_colaborador
          FROM dbo.SIS_COLABORADOR
          WHERE id_colaborador = @id
            AND estado_colaborador = N'Activo';
        `);

      const rol = await new sql.Request(transaction)
        .input("id", sql.BigInt, idRol)
        .query(`
          SELECT id_rol
          FROM dbo.SIS_ROL
          WHERE id_rol = @id AND habilitado = 1;
        `);

      if (!colaborador.recordset.length || !rol.recordset.length) {
        throw new Error("El colaborador o el rol no están activos.");
      }

      const cuentaExistente = await new sql.Request(transaction)
        .input("id_colaborador", sql.BigInt, idColaborador)
        .query(`
          SELECT id_usuario
          FROM dbo.SIS_USUARIO
          WHERE id_colaborador = @id_colaborador;
        `);

      if (cuentaExistente.recordset.length) {
        throw new Error("Este colaborador ya tiene una cuenta de acceso.");
      }

      const hash = await bcrypt.hash(b.contrasena, 12);

      const inserted = await new sql.Request(transaction)
        .input("id_colaborador", sql.BigInt, idColaborador)
        .input("nombre_usuario", sql.NVarChar(50), b.nombre_usuario.trim())
        .input("password_hash", sql.NVarChar(255), hash)
        .input("estado_usuario", sql.NVarChar(20), "Activo")
        .query(`
          INSERT INTO dbo.SIS_USUARIO
            (id_colaborador, nombre_usuario, password_hash, estado_usuario)
          OUTPUT INSERTED.id_usuario
          VALUES
            (@id_colaborador, @nombre_usuario, @password_hash, @estado_usuario);
        `);

      const idUsuario = inserted.recordset[0].id_usuario;

      await new sql.Request(transaction)
        .input("id_usuario", sql.BigInt, idUsuario)
        .input("id_rol", sql.BigInt, idRol)
        .query(`
          INSERT INTO dbo.SIS_USUARIO_ROL
            (id_usuario, id_rol, fecha_asignacion, estado_asignacion)
          VALUES
            (@id_usuario, @id_rol, SYSDATETIME(), N'Activo');
        `);

      if (incluyePermiso) {
        await guardarPermisoClaves(
          transaction,
          idUsuario,
          b.ver_claves_licencia,
          req.usuario.id_usuario
        );
      }

      await transaction.commit();

      return res.status(201).json({
        mensaje: "Cuenta creada y rol asignado.",
        id_usuario: idUsuario
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    if (error.number === 2601 || error.number === 2627) {
      return res.status(409).json({
        mensaje: "El colaborador o nombre de usuario ya tiene una cuenta."
      });
    }

    console.error("Error al crear usuario:", error.message);
    return res.status(500).json({
      mensaje: error.message || "No fue posible crear la cuenta."
    });
  }
});

router.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body;

  const incluyePermiso = Object.prototype.hasOwnProperty.call(
    b,
    "ver_claves_licencia"
  );

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      mensaje: "Identificador no válido."
    });
  }

  if (
    !b.estado_usuario &&
    !b.id_rol &&
    !b.contrasena &&
    !incluyePermiso
  ) {
    return res.status(400).json({
      mensaje: "No se recibieron cambios."
    });
  }

  if (
    b.estado_usuario &&
    !["Activo", "Inactivo"].includes(b.estado_usuario)
  ) {
    return res.status(400).json({
      mensaje: "Estado no válido."
    });
  }

  if (b.contrasena && b.contrasena.length < 10) {
    return res.status(400).json({
      mensaje: "La contraseña debe tener al menos 10 caracteres."
    });
  }

  if (
    incluyePermiso &&
    typeof b.ver_claves_licencia !== "boolean"
  ) {
    return res.status(400).json({
      mensaje: "El permiso de visualización de claves no es válido."
    });
  }

  if (b.id_rol) {
    const rolId = Number(b.id_rol);
    if (!Number.isSafeInteger(rolId) || rolId <= 0) {
      return res.status(400).json({
        mensaje: "El rol seleccionado no es válido."
      });
    }
  }

  try {
    const pool = await connectDB();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const exists = await new sql.Request(transaction)
        .input("id", sql.BigInt, id)
        .query(`
          SELECT id_usuario
          FROM dbo.SIS_USUARIO
          WHERE id_usuario = @id;
        `);

      if (!exists.recordset.length) {
        throw new Error("No se encontró la cuenta.");
      }

      if (incluyePermiso) {
        const admin = await esAdministrador(
          new sql.Request(transaction),
          req.usuario.id_usuario
        );

        if (!admin) {
          throw new Error("Solo un administrador puede modificar este permiso.");
        }

        await guardarPermisoClaves(
          transaction,
          id,
          b.ver_claves_licencia,
          req.usuario.id_usuario
        );
      }

      if (b.estado_usuario) {
        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .input("estado", sql.NVarChar(20), b.estado_usuario)
          .query(`
            UPDATE dbo.SIS_USUARIO
            SET estado_usuario = @estado
            WHERE id_usuario = @id;
          `);
      }

      if (b.contrasena) {
        const hash = await bcrypt.hash(b.contrasena, 12);

        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .input("hash", sql.NVarChar(255), hash)
          .query(`
            UPDATE dbo.SIS_USUARIO
            SET password_hash = @hash
            WHERE id_usuario = @id;
          `);
      }

      if (b.id_rol) {
        const rolId = Number(b.id_rol);

        const rol = await new sql.Request(transaction)
          .input("rol", sql.BigInt, rolId)
          .query(`
            SELECT id_rol
            FROM dbo.SIS_ROL
            WHERE id_rol = @rol AND habilitado = 1;
          `);

        if (!rol.recordset.length) {
          throw new Error("El rol seleccionado no está habilitado.");
        }

        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .query(`
            UPDATE dbo.SIS_USUARIO_ROL
            SET estado_asignacion = N'Inactivo',
                fecha_finalizacion = SYSDATETIME()
            WHERE id_usuario = @id
              AND estado_asignacion = N'Activo';
          `);

        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .input("rol", sql.BigInt, rolId)
          .query(`
            INSERT INTO dbo.SIS_USUARIO_ROL
              (id_usuario, id_rol, fecha_asignacion, estado_asignacion)
            VALUES
              (@id, @rol, SYSDATETIME(), N'Activo');
          `);
      }

      await transaction.commit();

      return res.json({
        mensaje: "Cuenta actualizada."
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    console.error("Error al actualizar usuario:", error.message);
    return res.status(500).json({
      mensaje: error.message || "No fue posible actualizar la cuenta."
    });
  }
});

module.exports = router;
