
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

const CODIGO_PERMISO_CLAVES = "INSTALACIONES_SOFTWARE_VER_CLAVES";
const DEPARTAMENTO_TECNICO = "SOPORTE E INFRAESTRUCTURA";

class ErrorValidacion extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

// ======================================================
// VALIDACIONES DE SEGURIDAD
// ======================================================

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
          AND (
            ur.fecha_finalizacion IS NULL
            OR ur.fecha_finalizacion > SYSDATETIME()
          )
          AND r.nombre = N'Administrador'
          AND r.habilitado = 1
      ) THEN 1 ELSE 0 END AS es_administrador;
    `);

  return resultado.recordset[0]?.es_administrador === 1;
}

// Exige que la operación sea realizada por un administrador.
async function exigirAdministrador(request, idUsuario) {
  const autorizado = await esAdministrador(request, idUsuario);

  if (!autorizado) {
    throw new ErrorValidacion(
      "Solo el Administrador puede gestionar las cuentas de usuario.",
      403
    );
  }
}

// Comprueba que el colaborador esté activo y pertenezca
// al departamento técnico.
async function validarColaboradorTecnico(request, idColaborador) {
  const resultado = await request
    .input("id_colaborador", sql.BigInt, idColaborador)
    .input("departamento", sql.NVarChar(100), DEPARTAMENTO_TECNICO)
    .query(`
      SELECT
        c.id_colaborador,
        c.nombre,
        c.apellidos,
        c.estado_colaborador,
        d.nombre AS departamento
      FROM dbo.SIS_COLABORADOR c WITH (UPDLOCK, HOLDLOCK)
      INNER JOIN dbo.CAT_DEPARTAMENTO d
        ON d.id_departamento = c.id_departamento
      WHERE c.id_colaborador = @id_colaborador
        AND c.estado_colaborador = N'Activo'
        AND UPPER(LTRIM(RTRIM(d.nombre))) = @departamento;
    `);

  if (!resultado.recordset.length) {
    throw new ErrorValidacion(
      "Solo se pueden gestionar cuentas de colaboradores activos de Soporte e Infraestructura."
    );
  }

  return resultado.recordset[0];
}

// Comprueba que el rol esté habilitado y sea técnico.
// Nunca permite asignar el rol protegido Administrador.
async function validarRolTecnico(request, idRol) {
  const resultado = await request
    .input("id_rol", sql.BigInt, idRol)
    .query(`
      SELECT
        id_rol,
        nombre,
        habilitado,
        es_rol_tecnico
      FROM dbo.SIS_ROL WITH (UPDLOCK, HOLDLOCK)
      WHERE id_rol = @id_rol
        AND habilitado = 1
        AND es_rol_tecnico = 1
        AND nombre <> N'Administrador';
    `);

  if (!resultado.recordset.length) {
    throw new ErrorValidacion(
      "El rol seleccionado no está habilitado o no corresponde a un rol técnico."
    );
  }

  return resultado.recordset[0];
}

// Comprueba si la cuenta pertenece al rol protegido Administrador.
async function esCuentaAdministrador(request, idUsuario) {
  const resultado = await request
    .input("id_usuario", sql.BigInt, idUsuario)
    .query(`
      SELECT CASE WHEN EXISTS (
        SELECT 1
        FROM dbo.SIS_USUARIO_ROL ur WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.SIS_ROL r
          ON r.id_rol = ur.id_rol
        WHERE ur.id_usuario = @id_usuario
          AND ur.estado_asignacion = N'Activo'
          AND (
            ur.fecha_finalizacion IS NULL
            OR ur.fecha_finalizacion > SYSDATETIME()
          )
          AND r.nombre = N'Administrador'
      ) THEN 1 ELSE 0 END AS es_administrador;
    `);

  return resultado.recordset[0]?.es_administrador === 1;
}

// Obtiene la cuenta y bloquea su registro durante la actualización.
async function obtenerCuentaBloqueada(request, idUsuario) {
  const resultado = await request
    .input("id_usuario_bloqueado", sql.BigInt, idUsuario)
    .query(`
      SELECT
        id_usuario,
        id_colaborador,
        estado_usuario
      FROM dbo.SIS_USUARIO WITH (UPDLOCK, HOLDLOCK)
      WHERE id_usuario = @id_usuario_bloqueado;
    `);

  if (!resultado.recordset.length) {
    throw new ErrorValidacion(
      "No se encontró la cuenta.",
      404
    );
  }

  return resultado.recordset[0];
}

// Obtiene el rol técnico actualmente asignado.
async function obtenerRolActual(request, idUsuario) {
  const resultado = await request
    .input("id_usuario_rol_actual", sql.BigInt, idUsuario)
    .query(`
      SELECT TOP 1
        ur.id_rol,
        r.nombre
      FROM dbo.SIS_USUARIO_ROL ur WITH (UPDLOCK, HOLDLOCK)
      INNER JOIN dbo.SIS_ROL r
        ON r.id_rol = ur.id_rol
      WHERE ur.id_usuario = @id_usuario_rol_actual
        AND ur.estado_asignacion = N'Activo'
        AND (
          ur.fecha_finalizacion IS NULL
          OR ur.fecha_finalizacion > SYSDATETIME()
        )
      ORDER BY
        ur.fecha_asignacion DESC,
        ur.id_rol DESC;
    `);

  return resultado.recordset[0] || null;
}

// ======================================================
// PERMISOS INDIVIDUALES
// ======================================================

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
      FROM dbo.SIS_PERMISO WITH (UPDLOCK, HOLDLOCK)
      WHERE codigo = @codigo
        AND habilitado = 1;
    `);

  if (!permiso.recordset.length) {
    throw new ErrorValidacion(
      "No se encontró el permiso habilitado para visualizar claves."
    );
  }

  const idPermiso = permiso.recordset[0].id_permiso;

  const actualizado = await new sql.Request(transaction)
    .input("id_usuario", sql.BigInt, idUsuario)
    .input("id_permiso", sql.BigInt, idPermiso)
    .input("autorizado", sql.Bit, autorizado)
    .input("asignador", sql.BigInt, idAsignador)
    .query(`
      UPDATE dbo.SIS_USUARIO_PERMISO WITH (UPDLOCK, HOLDLOCK)
      SET
        autorizado = @autorizado,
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
        INSERT INTO dbo.SIS_USUARIO_PERMISO (
          id_usuario,
          id_permiso,
          autorizado,
          id_usuario_asignador
        )
        VALUES (
          @id_usuario,
          @id_permiso,
          @autorizado,
          @asignador
        );
      `);
  }
}

// ======================================================
// CONSULTAR USUARIOS
// ======================================================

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
        rolActual.id_rol AS rolId,
        rolActual.nombre AS rol,
        CAST(
          CASE
            WHEN rolActual.nombre = N'Administrador' THEN 1
            ELSE ISNULL(up.autorizado, 0)
          END AS BIT
        ) AS ver_claves_licencia,
        CAST(
          CASE
            WHEN rolActual.nombre = N'Administrador' THEN 1
            ELSE 0
          END AS BIT
        ) AS protegido
      FROM dbo.SIS_USUARIO u
      INNER JOIN dbo.SIS_COLABORADOR c
        ON c.id_colaborador = u.id_colaborador
      LEFT JOIN dbo.CAT_DEPARTAMENTO d
        ON d.id_departamento = c.id_departamento
      OUTER APPLY (
        SELECT TOP 1
          r.id_rol,
          r.nombre
        FROM dbo.SIS_USUARIO_ROL ur
        INNER JOIN dbo.SIS_ROL r
          ON r.id_rol = ur.id_rol
        WHERE ur.id_usuario = u.id_usuario
          AND ur.estado_asignacion = N'Activo'
          AND (
            ur.fecha_finalizacion IS NULL
            OR ur.fecha_finalizacion > SYSDATETIME()
          )
          AND r.habilitado = 1
        ORDER BY
          ur.fecha_asignacion DESC,
          ur.id_rol DESC
      ) rolActual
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

// ======================================================
// CREAR CUENTA DE USUARIO
// ======================================================

router.post("/", async (req, res) => {
  const b = req.body || {};

  const idColaborador = Number(b.id_colaborador);
  const idRol = Number(b.id_rol);
  const nombreUsuario = String(b.nombre_usuario || "").trim();
  const contrasena = b.contrasena;

  const incluyePermiso = Object.prototype.hasOwnProperty.call(
    b,
    "ver_claves_licencia"
  );

  if (
    !Number.isSafeInteger(idColaborador) ||
    idColaborador <= 0 ||
    !Number.isSafeInteger(idRol) ||
    idRol <= 0 ||
    !nombreUsuario ||
    nombreUsuario.length > 50 ||
    typeof contrasena !== "string" ||
    contrasena.length < 10
  ) {
    return res.status(400).json({
      mensaje: "Selecciona un colaborador y rol válidos, indica un nombre de usuario de máximo 50 caracteres y una contraseña de al menos 10 caracteres."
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

  let transaction;

  try {
    const pool = await connectDB();

    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    try {
      await exigirAdministrador(
        new sql.Request(transaction),
        req.usuario.id_usuario
      );

      await validarColaboradorTecnico(
        new sql.Request(transaction),
        idColaborador
      );

      await validarRolTecnico(
        new sql.Request(transaction),
        idRol
      );

      const cuentaExistente = await new sql.Request(transaction)
        .input("id_colaborador", sql.BigInt, idColaborador)
        .query(`
          SELECT id_usuario
          FROM dbo.SIS_USUARIO WITH (UPDLOCK, HOLDLOCK)
          WHERE id_colaborador = @id_colaborador;
        `);

      if (cuentaExistente.recordset.length) {
        throw new ErrorValidacion(
          "Este colaborador ya tiene una cuenta de acceso.",
          409
        );
      }

      const usuarioExistente = await new sql.Request(transaction)
        .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
        .query(`
          SELECT id_usuario
          FROM dbo.SIS_USUARIO WITH (UPDLOCK, HOLDLOCK)
          WHERE nombre_usuario = @nombre_usuario;
        `);

      if (usuarioExistente.recordset.length) {
        throw new ErrorValidacion(
          "Ese nombre de usuario ya está registrado.",
          409
        );
      }

      const hash = await bcrypt.hash(contrasena, 12);

      const inserted = await new sql.Request(transaction)
        .input("id_colaborador", sql.BigInt, idColaborador)
        .input("nombre_usuario", sql.NVarChar(50), nombreUsuario)
        .input("password_hash", sql.NVarChar(255), hash)
        .input("estado_usuario", sql.NVarChar(20), "Activo")
        .query(`
          INSERT INTO dbo.SIS_USUARIO (
            id_colaborador,
            nombre_usuario,
            password_hash,
            estado_usuario
          )
          OUTPUT INSERTED.id_usuario
          VALUES (
            @id_colaborador,
            @nombre_usuario,
            @password_hash,
            @estado_usuario
          );
        `);

      const idUsuario = inserted.recordset[0].id_usuario;

      await new sql.Request(transaction)
        .input("id_usuario", sql.BigInt, idUsuario)
        .input("id_rol", sql.BigInt, idRol)
        .query(`
          INSERT INTO dbo.SIS_USUARIO_ROL (
            id_usuario,
            id_rol,
            fecha_asignacion,
            estado_asignacion
          )
          VALUES (
            @id_usuario,
            @id_rol,
            SYSDATETIME(),
            N'Activo'
          );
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
        mensaje: "Cuenta creada y rol técnico asignado.",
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

    if (error instanceof ErrorValidacion) {
      return res.status(error.status).json({
        mensaje: error.message
      });
    }

    console.error("Error al crear usuario:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible crear la cuenta."
    });
  }
});

// ======================================================
// ACTUALIZAR CUENTA DE USUARIO
// ======================================================

router.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};

  const incluyeEstado = Object.prototype.hasOwnProperty.call(
    b,
    "estado_usuario"
  );

  const incluyeRol = Object.prototype.hasOwnProperty.call(
    b,
    "id_rol"
  );

  const incluyeContrasena = Object.prototype.hasOwnProperty.call(
    b,
    "contrasena"
  );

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
    !incluyeEstado &&
    !incluyeRol &&
    !incluyeContrasena &&
    !incluyePermiso
  ) {
    return res.status(400).json({
      mensaje: "No se recibieron cambios."
    });
  }

  if (
    incluyeEstado &&
    !["Activo", "Inactivo"].includes(b.estado_usuario)
  ) {
    return res.status(400).json({
      mensaje: "Estado no válido."
    });
  }

  if (
    incluyeContrasena &&
    (
      typeof b.contrasena !== "string" ||
      b.contrasena.length < 10
    )
  ) {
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

  const rolId = incluyeRol ? Number(b.id_rol) : null;

  if (
    incluyeRol &&
    (!Number.isSafeInteger(rolId) || rolId <= 0)
  ) {
    return res.status(400).json({
      mensaje: "El rol seleccionado no es válido."
    });
  }

  let transaction;

  try {
    const pool = await connectDB();

    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    try {
      await exigirAdministrador(
        new sql.Request(transaction),
        req.usuario.id_usuario
      );

      const cuenta = await obtenerCuentaBloqueada(
        new sql.Request(transaction),
        id
      );

      const cuentaProtegida = await esCuentaAdministrador(
        new sql.Request(transaction),
        id
      );

      if (cuentaProtegida) {
        throw new ErrorValidacion(
          "La cuenta del Administrador está protegida y no puede modificarse desde este módulo.",
          403
        );
      }

      // Si se reactiva la cuenta o se cambia el rol,
      // el colaborador debe continuar siendo técnico y estar activo.
      const requiereColaboradorTecnico =
        (incluyeEstado && b.estado_usuario === "Activo") ||
        incluyeRol;

      if (requiereColaboradorTecnico) {
        await validarColaboradorTecnico(
          new sql.Request(transaction),
          cuenta.id_colaborador
        );
      }

      let rolActual = null;

      if (incluyeRol) {
        await validarRolTecnico(
          new sql.Request(transaction),
          rolId
        );

        rolActual = await obtenerRolActual(
          new sql.Request(transaction),
          id
        );
      }

      if (incluyePermiso) {
        await guardarPermisoClaves(
          transaction,
          id,
          b.ver_claves_licencia,
          req.usuario.id_usuario
        );
      }

      if (incluyeEstado) {
        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .input("estado", sql.NVarChar(20), b.estado_usuario)
          .query(`
            UPDATE dbo.SIS_USUARIO
            SET estado_usuario = @estado
            WHERE id_usuario = @id;
          `);
      }

      if (incluyeContrasena) {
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

      // Solo cambia la asignación si el rol seleccionado
      // realmente es diferente al que tiene actualmente.
      if (
        incluyeRol &&
        (
          !rolActual ||
          Number(rolActual.id_rol) !== rolId
        )
      ) {
        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .query(`
            UPDATE dbo.SIS_USUARIO_ROL
            SET
              estado_asignacion = N'Inactivo',
              fecha_finalizacion = SYSDATETIME()
            WHERE id_usuario = @id
              AND estado_asignacion = N'Activo';
          `);

        await new sql.Request(transaction)
          .input("id", sql.BigInt, id)
          .input("rol", sql.BigInt, rolId)
          .query(`
            INSERT INTO dbo.SIS_USUARIO_ROL (
              id_usuario,
              id_rol,
              fecha_asignacion,
              estado_asignacion
            )
            VALUES (
              @id,
              @rol,
              SYSDATETIME(),
              N'Activo'
            );
          `);
      }

      await transaction.commit();

      return res.json({
        mensaje: "Cuenta actualizada correctamente."
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  } catch (error) {
    if (error.number === 2601 || error.number === 2627) {
      return res.status(409).json({
        mensaje: "No fue posible guardar los cambios por un registro duplicado."
      });
    }

    if (error instanceof ErrorValidacion) {
      return res.status(error.status).json({
        mensaje: error.message
      });
    }

    console.error("Error al actualizar usuario:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible actualizar la cuenta."
    });
  }
});

module.exports = router;
