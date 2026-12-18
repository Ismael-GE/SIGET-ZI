
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const { connectDB, sql } = require("../config/database");

const CODIGO_PERMISO_CLAVES = "INSTALACIONES_SOFTWARE_VER_CLAVES";
const DEPARTAMENTO_TECNICO = "TECNOLOGÍAS DE LA INFORMACIÓN";

class ErrorValidacion extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

// VALIDACIONES DE SEGURIDAD

// Comprueba si la cuenta pertenece al Administrador.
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

// Comprueba si la cuenta pertenece a un técnico activo.
async function esTecnicoActivo(request, idUsuario) {
  const resultado = await request
    .input("id_tecnico_consulta", sql.BigInt, idUsuario)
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
        WHERE u.id_usuario = @id_tecnico_consulta
          AND u.estado_usuario = N'Activo'
          AND c.estado_colaborador = N'Activo'
          AND ur.estado_asignacion = N'Activo'
          AND (
            ur.fecha_finalizacion IS NULL
            OR ur.fecha_finalizacion > SYSDATETIME()
          )
          AND r.habilitado = 1
          AND r.es_rol_tecnico = 1
          AND r.nombre <> N'Administrador'
      ) THEN 1 ELSE 0 END AS es_tecnico;
    `);

  return resultado.recordset[0]?.es_tecnico === 1;
}

// Exige que la operación sea realizada por un Administrador.
async function exigirAdministrador(request, idUsuario) {
  const autorizado = await esAdministrador(request, idUsuario);

  if (!autorizado) {
    throw new ErrorValidacion(
      "Solo el Administrador puede gestionar las cuentas de usuario.",
      403
    );
  }
}

// Permite consultar expedientes al Administrador y a técnicos activos.
async function exigirAccesoHistorial(request, idUsuario) {
  if (await esAdministrador(request, idUsuario)) {
    return;
  }

  if (await esTecnicoActivo(request, idUsuario)) {
    return;
  }

  throw new ErrorValidacion(
    "No tienes autorización para consultar los expedientes de usuarios.",
    403
  );
}

// Comprueba que el colaborador esté activo y pertenezca al departamento técnico.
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
        AND UPPER(LTRIM(RTRIM(d.nombre))) COLLATE Latin1_General_100_CI_AI
            = @departamento COLLATE Latin1_General_100_CI_AI;
    `);

  if (!resultado.recordset.length) {
    throw new ErrorValidacion(
      "Solo se pueden gestionar cuentas de colaboradores activos de Tecnologías de la Información."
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
        estado_usuario,
        nombre_usuario
      FROM dbo.SIS_USUARIO WITH (UPDLOCK, HOLDLOCK)
      WHERE id_usuario = @id_usuario_bloqueado;
    `);

  if (!resultado.recordset.length) {
    throw new ErrorValidacion("No se encontró la cuenta.", 404);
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

// PERMISOS INDIVIDUALES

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

// AUDITORÍA

// Registra la creación de una cuenta.
async function registrarAltaUsuario(
  transaction,
  idAdministrador,
  idUsuarioAfectado,
  nombreUsuario,
  direccionIp
) {
  await new sql.Request(transaction)
    .input("id_administrador", sql.BigInt, idAdministrador)
    .input("id_afectado", sql.BigInt, idUsuarioAfectado)
    .input("modulo", sql.NVarChar(80), "Usuarios")
    .input("accion", sql.NVarChar(100), "Alta de usuario")
    .input("tabla", sql.NVarChar(128), "SIS_USUARIO")
    .input(
      "descripcion",
      sql.NVarChar(1000),
      `El Administrador creó la cuenta '${nombreUsuario}' (ID: ${idUsuarioAfectado}).`
    )
    .input("resultado", sql.NVarChar(30), "Exitoso")
    .input("direccion_ip", sql.VarChar(45), direccionIp || null)
    .query(`
      INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD (
        id_usuario,
        modulo,
        accion,
        tabla_afectada,
        id_registro_afectado,
        descripcion,
        resultado,
        direccion_ip
      )
      VALUES (
        @id_administrador,
        @modulo,
        @accion,
        @tabla,
        @id_afectado,
        @descripcion,
        @resultado,
        @direccion_ip
      );
    `);
}

// Registra la baja de una cuenta.
async function registrarBajaUsuario(
  transaction,
  idAdministrador,
  idUsuarioAfectado,
  nombreUsuario,
  direccionIp
) {
  await new sql.Request(transaction)
    .input("id_administrador", sql.BigInt, idAdministrador)
    .input("id_afectado", sql.BigInt, idUsuarioAfectado)
    .input("modulo", sql.NVarChar(80), "Usuarios")
    .input("accion", sql.NVarChar(100), "Baja de usuario")
    .input("tabla", sql.NVarChar(128), "SIS_USUARIO")
    .input(
      "descripcion",
      sql.NVarChar(1000),
      `El Administrador dio de baja la cuenta '${nombreUsuario}' (ID: ${idUsuarioAfectado}).`
    )
    .input("resultado", sql.NVarChar(30), "Exitoso")
    .input("direccion_ip", sql.VarChar(45), direccionIp || null)
    .query(`
      INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD (
        id_usuario,
        modulo,
        accion,
        tabla_afectada,
        id_registro_afectado,
        descripcion,
        resultado,
        direccion_ip
      )
      VALUES (
        @id_administrador,
        @modulo,
        @accion,
        @tabla,
        @id_afectado,
        @descripcion,
        @resultado,
        @direccion_ip
      );
    `);
}

// Registra modificaciones administrativas de una cuenta.
async function registrarCambioUsuario(
  transaction,
  idAdministrador,
  idUsuarioAfectado,
  accion,
  descripcion,
  direccionIp
) {
  await new sql.Request(transaction)
    .input("id_administrador", sql.BigInt, idAdministrador)
    .input("id_afectado", sql.BigInt, idUsuarioAfectado)
    .input("accion", sql.NVarChar(100), accion)
    .input("descripcion", sql.NVarChar(1000), descripcion)
    .input("direccion_ip", sql.VarChar(45), direccionIp || null)
    .query(`
      INSERT INTO dbo.SIS_REGISTRO_ACTIVIDAD (
        id_usuario,
        modulo,
        accion,
        tabla_afectada,
        id_registro_afectado,
        descripcion,
        resultado,
        direccion_ip
      )
      VALUES (
        @id_administrador,
        N'Usuarios',
        @accion,
        N'SIS_USUARIO',
        @id_afectado,
        @descripcion,
        N'Exitoso',
        @direccion_ip
      );
    `);
}

// CONSULTAR USUARIOS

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

// CONSULTAR EXPEDIENTE HISTÓRICO DE UN TÉCNICO
// Solo lectura para Administrador y técnicos activos.

router.get("/historial/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      mensaje: "Identificador de usuario no válido."
    });
  }

  try {
    const pool = await connectDB();
    const idSolicitante = req.usuario?.id_usuario;

    if (!idSolicitante) {
      throw new ErrorValidacion(
        "No se pudo identificar al usuario que realiza la consulta.",
        401
      );
    }

    await exigirAccesoHistorial(
      new sql.Request(pool),
      idSolicitante
    );

    // Recupera también las cuentas inactivas.
    const usuarioResult = await new sql.Request(pool)
      .input("id_usuario", sql.BigInt, id)
      .query(`
        SELECT
          u.id_usuario,
          u.id_colaborador,
          u.nombre_usuario,
          u.estado_usuario,
          u.fecha_creacion,
          u.ultimo_acceso,
          c.nombre,
          c.apellidos,
          c.correo,
          c.estado_colaborador,
          d.nombre AS departamento
        FROM dbo.SIS_USUARIO u
        INNER JOIN dbo.SIS_COLABORADOR c
          ON c.id_colaborador = u.id_colaborador
        LEFT JOIN dbo.CAT_DEPARTAMENTO d
          ON d.id_departamento = c.id_departamento
        WHERE u.id_usuario = @id_usuario
          AND EXISTS (
            SELECT 1
            FROM dbo.SIS_USUARIO_ROL ur
            INNER JOIN dbo.SIS_ROL r
              ON r.id_rol = ur.id_rol
            WHERE ur.id_usuario = u.id_usuario
              AND r.es_rol_tecnico = 1
              AND r.nombre <> N'Administrador'
          );
      `);

    if (!usuarioResult.recordset.length) {
      return res.status(404).json({
        mensaje: "No se encontró el expediente del técnico."
      });
    }

    const usuario = usuarioResult.recordset[0];

    // Historial de roles asignados.
    const rolesResult = await new sql.Request(pool)
      .input("id_usuario", sql.BigInt, id)
      .query(`
        SELECT
          r.nombre AS rol,
          ur.fecha_asignacion,
          ur.fecha_finalizacion,
          ur.estado_asignacion
        FROM dbo.SIS_USUARIO_ROL ur
        INNER JOIN dbo.SIS_ROL r
          ON r.id_rol = ur.id_rol
        WHERE ur.id_usuario = @id_usuario
        ORDER BY ur.fecha_asignacion DESC;
      `);

    // Estado actual del permiso individual.
    const permisosResult = await new sql.Request(pool)
      .input("id_usuario", sql.BigInt, id)
      .query(`
        SELECT
          p.codigo AS permiso,
          up.autorizado,
          up.fecha_asignacion,
          up.id_usuario_asignador,
          asignador.nombre_usuario AS usuario_asignador
        FROM dbo.SIS_USUARIO_PERMISO up
        INNER JOIN dbo.SIS_PERMISO p
          ON p.id_permiso = up.id_permiso
        LEFT JOIN dbo.SIS_USUARIO asignador
          ON asignador.id_usuario = up.id_usuario_asignador
        WHERE up.id_usuario = @id_usuario
        ORDER BY up.fecha_asignacion DESC;
      `);

    // Actividades atribuibles al técnico.
    const actividadesResult = await new sql.Request(pool)
      .input("id_usuario", sql.BigInt, id)
      .input("id_colaborador", sql.BigInt, usuario.id_colaborador)
      .query(`
        SELECT
          historial.fecha,
          historial.modulo,
          historial.accion,
          historial.detalle,
          historial.resultado,
          historial.tabla,
          historial.id_registro
        FROM (
          /* Acciones realizadas por el técnico y acciones administrativas
             registradas sobre su cuenta. */
          SELECT
            a.fecha_hora AS fecha,
            a.modulo,
            a.accion,
            a.descripcion AS detalle,
            a.resultado,
            a.tabla_afectada AS tabla,
            a.id_registro_afectado AS id_registro
          FROM dbo.SIS_REGISTRO_ACTIVIDAD a
          WHERE a.id_usuario = @id_usuario
             OR (
               a.tabla_afectada = N'SIS_USUARIO'
               AND a.id_registro_afectado = @id_usuario
             )

          UNION ALL

          /* Movimientos del Kardex realizados por el técnico. */
          SELECT
            e.fecha_evento,
            N'Kardex',
            te.nombre,
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | ',
              ISNULL(e.descripcion, N''),
              CASE
                WHEN e.estado_anterior IS NOT NULL
                  OR e.estado_nuevo IS NOT NULL
                THEN CONCAT(
                  N' | Estado anterior: ',
                  ISNULL(e.estado_anterior, N'No indicado'),
                  N' | Estado nuevo: ',
                  ISNULL(e.estado_nuevo, N'No indicado')
                )
                ELSE N''
              END,
              CASE
                WHEN e.observaciones IS NOT NULL
                THEN CONCAT(N' | Observaciones: ', e.observaciones)
                ELSE N''
              END
            ),
            N'Registrado',
            N'SIS_EVENTO_ACTIVO',
            e.id_evento
          FROM dbo.SIS_EVENTO_ACTIVO e
          INNER JOIN dbo.CAT_TIPO_EVENTO te
            ON te.id_tipo_evento = e.id_tipo_evento
          LEFT JOIN dbo.SIS_ACTIVO act
            ON act.id_activo = e.id_activo
          WHERE e.id_usuario = @id_usuario

          UNION ALL

          /* Activos entregados por el técnico. */
          SELECT
            a.fecha_asignacion,
            N'Asignaciones',
            N'Entrega de activo',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Marca: ',
              ISNULL(act.marca, N''),
              N' | Modelo: ',
              ISNULL(act.modelo, N''),
              N' | Estado: ',
              ISNULL(a.estado_asignacion, N'')
            ),
            ISNULL(a.estado_asignacion, N'Registrado'),
            N'SIS_ASIGNACION_ACTIVO',
            a.id_asignacion
          FROM dbo.SIS_ASIGNACION_ACTIVO a
          INNER JOIN dbo.SIS_ACTIVO act
            ON act.id_activo = a.id_activo
          WHERE a.id_usuario_entrega = @id_usuario

          UNION ALL

          /* Activos recibidos por el técnico. */
          SELECT
            COALESCE(a.fecha_devolucion_real, a.fecha_asignacion),
            N'Asignaciones',
            N'Recepción de activo',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Marca: ',
              ISNULL(act.marca, N''),
              N' | Modelo: ',
              ISNULL(act.modelo, N''),
              N' | Condición de entrega: ',
              ISNULL(a.condicion_entrega, N''),
              N' | Condición de devolución: ',
              ISNULL(a.condicion_devolucion, N'')
            ),
            ISNULL(a.estado_asignacion, N'Registrado'),
            N'SIS_ASIGNACION_ACTIVO',
            a.id_asignacion
          FROM dbo.SIS_ASIGNACION_ACTIVO a
          INNER JOIN dbo.SIS_ACTIVO act
            ON act.id_activo = a.id_activo
          WHERE a.id_usuario_recepcion = @id_usuario

          UNION ALL

          /* Incidencias atendidas por el técnico. */
          SELECT
            COALESCE(i.fecha_cierre, i.fecha_reporte),
            N'Incidencias',
            N'Atención de incidencia',
            CONCAT(
              ISNULL(i.titulo, N'Incidencia'),
              N' | ',
              ISNULL(i.descripcion, N''),
              CASE
                WHEN i.solucion IS NOT NULL
                THEN CONCAT(N' | Solución: ', i.solucion)
                ELSE N''
              END
            ),
            ISNULL(i.estado_incidencia, N'Registrada'),
            N'SIS_INCIDENCIA',
            i.id_incidencia
          FROM dbo.SIS_INCIDENCIA i
          WHERE i.id_usuario_tecnico = @id_usuario

          UNION ALL

          /* Incidencias registradas por el técnico.
             Evita duplicar si también fue el técnico asignado. */
          SELECT
            i.fecha_reporte,
            N'Incidencias',
            N'Registro de incidencia',
            CONCAT(
              ISNULL(i.titulo, N'Incidencia'),
              N' | ',
              ISNULL(i.descripcion, N'')
            ),
            ISNULL(i.estado_incidencia, N'Registrada'),
            N'SIS_INCIDENCIA',
            i.id_incidencia
          FROM dbo.SIS_INCIDENCIA i
          WHERE i.id_usuario_registro = @id_usuario
            AND (
              i.id_usuario_tecnico IS NULL
              OR i.id_usuario_tecnico <> @id_usuario
            )

          UNION ALL

          /* Mantenimientos realizados por el técnico interno.
             id_tecnico_interno referencia al colaborador. */
          SELECT
            COALESCE(
              m.fecha_finalizacion,
              m.fecha_inicio,
              m.fecha_solicitud
            ),
            N'Mantenimientos',
            N'Mantenimiento realizado',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Diagnóstico: ',
              ISNULL(m.diagnostico, N''),
              N' | Actividades: ',
              ISNULL(m.actividades_realizadas, N''),
              N' | Resultado: ',
              ISNULL(m.resultado, N'')
            ),
            ISNULL(m.estado_mantenimiento, N'Registrado'),
            N'SIS_MANTENIMIENTO',
            m.id_mantenimiento
          FROM dbo.SIS_MANTENIMIENTO m
          LEFT JOIN dbo.SIS_ACTIVO act
            ON act.id_activo = m.id_activo
          WHERE m.id_tecnico_interno = @id_colaborador

          UNION ALL

          /* Mantenimientos registrados por el técnico.
             Evita duplicar si también fue el técnico interno. */
          SELECT
            COALESCE(
              m.fecha_finalizacion,
              m.fecha_inicio,
              m.fecha_solicitud
            ),
            N'Mantenimientos',
            N'Registro de mantenimiento',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Falla: ',
              ISNULL(m.falla_reportada, N''),
              N' | Diagnóstico: ',
              ISNULL(m.diagnostico, N'')
            ),
            ISNULL(m.estado_mantenimiento, N'Registrado'),
            N'SIS_MANTENIMIENTO',
            m.id_mantenimiento
          FROM dbo.SIS_MANTENIMIENTO m
          LEFT JOIN dbo.SIS_ACTIVO act
            ON act.id_activo = m.id_activo
          WHERE m.id_usuario_registro = @id_usuario
            AND (
              m.id_tecnico_interno IS NULL
              OR m.id_tecnico_interno <> @id_colaborador
            )

          UNION ALL

          /* Activos registrados por el técnico. */
          SELECT
            act.fecha_creacion,
            N'Inventario',
            N'Alta de activo',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Marca: ',
              ISNULL(act.marca, N''),
              N' | Modelo: ',
              ISNULL(act.modelo, N'')
            ),
            N'Registrado',
            N'SIS_ACTIVO',
            act.id_activo
          FROM dbo.SIS_ACTIVO act
          WHERE act.id_usuario_registro = @id_usuario

          UNION ALL

          /* Actualizaciones de activos realizadas por el técnico. */
          SELECT
            act.fecha_actualizacion,
            N'Inventario',
            N'Actualización de activo',
            CONCAT(
              N'Activo: ',
              ISNULL(act.numero_inventario, N'Sin número'),
              N' | Marca: ',
              ISNULL(act.marca, N''),
              N' | Modelo: ',
              ISNULL(act.modelo, N'')
            ),
            N'Actualizado',
            N'SIS_ACTIVO',
            act.id_activo
          FROM dbo.SIS_ACTIVO act
          WHERE act.id_usuario_actualizacion = @id_usuario
            AND ISNULL(act.id_usuario_actualizacion, 0)
                <> ISNULL(act.id_usuario_registro, 0)
        ) historial
        ORDER BY historial.fecha DESC;
      `);

    return res.json({
      usuario,
      roles: rolesResult.recordset,
      permisos: permisosResult.recordset,
      actividades: actividadesResult.recordset
    });

  } catch (error) {
    if (error instanceof ErrorValidacion) {
      return res.status(error.status).json({
        mensaje: error.message
      });
    }

    console.error("Error al consultar historial de usuario:", error);

    return res.status(500).json({
      mensaje: "No fue posible consultar el historial del técnico."
    });
  }
});

// CREAR CUENTA DE USUARIO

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

      // Registra el alta dentro de la misma transacción.
      await registrarAltaUsuario(
        transaction,
        req.usuario.id_usuario,
        idUsuario,
        nombreUsuario,
        req.ip
      );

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

// ACTUALIZAR CUENTA DE USUARIO
// PUT no permite activar ni desactivar cuentas.
// La baja lógica se realiza exclusivamente mediante DELETE.

router.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};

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

  if (!incluyeRol && !incluyeContrasena && !incluyePermiso) {
    return res.status(400).json({
      mensaje: "No se recibieron cambios. Para dar de baja una cuenta utiliza la operación correspondiente."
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

      if (cuenta.estado_usuario !== "Activo") {
        throw new ErrorValidacion(
          "No se pueden modificar cuentas inactivas.",
          409
        );
      }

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

      if (incluyeRol) {
        await validarColaboradorTecnico(
          new sql.Request(transaction),
          cuenta.id_colaborador
        );
      }

      let rolActual = null;
      let rolSeleccionado = null;

      if (incluyeRol) {
        rolSeleccionado = await validarRolTecnico(
          new sql.Request(transaction),
          rolId
        );

        rolActual = await obtenerRolActual(
          new sql.Request(transaction),
          id
        );
      }

      // Cambia el permiso y registra la acción administrativa.
      if (incluyePermiso) {
        await guardarPermisoClaves(
          transaction,
          id,
          b.ver_claves_licencia,
          req.usuario.id_usuario
        );

        await registrarCambioUsuario(
          transaction,
          req.usuario.id_usuario,
          id,
          "Cambio de permiso",
          `El Administrador ${b.ver_claves_licencia ? "autorizó" : "retiró"} el permiso de visualización de claves de software para la cuenta '${cuenta.nombre_usuario}'.`,
          req.ip
        );
      }

      // Actualiza la contraseña sin guardar su contenido en auditoría.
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

        await registrarCambioUsuario(
          transaction,
          req.usuario.id_usuario,
          id,
          "Cambio de contraseña",
          `El Administrador actualizó la contraseña de la cuenta '${cuenta.nombre_usuario}'.`,
          req.ip
        );
      }

      // Cambia el rol únicamente si es diferente al actual.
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

        await registrarCambioUsuario(
          transaction,
          req.usuario.id_usuario,
          id,
          "Cambio de rol",
          `Cambio de rol de '${rolActual?.nombre || "Sin rol"}' a '${rolSeleccionado.nombre}' para la cuenta '${cuenta.nombre_usuario}'.`,
          req.ip
        );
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

// DAR DE BAJA UNA CUENTA DE USUARIO
// Exclusivo del Administrador. Conserva todos los registros históricos.

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      mensaje: "Identificador de usuario no válido."
    });
  }

  let transaction;

  try {
    const pool = await connectDB();

    transaction = new sql.Transaction(pool);
    await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

    try {
      const idAdministrador = req.usuario?.id_usuario;

      if (!idAdministrador) {
        throw new ErrorValidacion(
          "No se pudo identificar al Administrador.",
          401
        );
      }

      await exigirAdministrador(
        new sql.Request(transaction),
        idAdministrador
      );

      const cuenta = await new sql.Request(transaction)
        .input("id_usuario", sql.BigInt, id)
        .query(`
          SELECT
            id_usuario,
            nombre_usuario,
            estado_usuario
          FROM dbo.SIS_USUARIO WITH (UPDLOCK, HOLDLOCK)
          WHERE id_usuario = @id_usuario;
        `);

      if (!cuenta.recordset.length) {
        throw new ErrorValidacion(
          "No se encontró la cuenta que deseas dar de baja.",
          404
        );
      }

      const usuario = cuenta.recordset[0];

      const cuentaProtegida = await esCuentaAdministrador(
        new sql.Request(transaction),
        id
      );

      if (cuentaProtegida) {
        throw new ErrorValidacion(
          "La cuenta Administrador está protegida y no puede darse de baja.",
          403
        );
      }

      if (usuario.estado_usuario === "Inactivo") {
        throw new ErrorValidacion(
          "La cuenta ya se encuentra inactiva.",
          409
        );
      }

      await new sql.Request(transaction)
        .input("id_usuario", sql.BigInt, id)
        .query(`
          UPDATE dbo.SIS_USUARIO
          SET estado_usuario = N'Inactivo'
          WHERE id_usuario = @id_usuario;
        `);

      await registrarBajaUsuario(
        transaction,
        idAdministrador,
        id,
        usuario.nombre_usuario,
        req.ip
      );

      await transaction.commit();

      return res.json({
        mensaje: "La cuenta fue dada de baja correctamente. Su historial se conservó."
      });

    } catch (error) {
      if (transaction) {
        await transaction.rollback();
      }

      throw error;
    }

  } catch (error) {
    if (error instanceof ErrorValidacion) {
      return res.status(error.status).json({
        mensaje: error.message
      });
    }

    console.error("Error al dar de baja usuario:", error.message);

    return res.status(500).json({
      mensaje: "No fue posible dar de baja la cuenta."
    });
  }
});

module.exports = router;
