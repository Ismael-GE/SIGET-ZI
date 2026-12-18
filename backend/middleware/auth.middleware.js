
const crypto = require("crypto");
const { connectDB, sql } = require("../config/database");

// GENERACIÓN DEL TOKEN
function firmarToken(usuario) {
  const secreto = process.env.JWT_SECRET;
  const idUsuario = String(usuario?.id_usuario ?? "");
  const duracion = Number(process.env.SESSION_TTL_SECONDS || 28800);

  if (!secreto || secreto.length < 32) {
    throw new Error("JWT_SECRET debe contener al menos 32 caracteres.");
  }

  if (!/^[1-9]\d*$/.test(idUsuario)) {
    throw new Error("El ID del usuario no es válido.");
  }

  if (!Number.isSafeInteger(duracion) || duracion <= 0) {
    throw new Error("La duración de la sesión no es válida.");
  }

  const ahora = Math.floor(Date.now() / 1000);

  const payload = Buffer.from(JSON.stringify({
    sub: idUsuario,
    iat: ahora,
    exp: ahora + duracion
  })).toString("base64url");

  const firma = crypto
    .createHmac("sha256", secreto)
    .update(payload)
    .digest("base64url");

  return `${payload}.${firma}`;
}

// VALIDACIÓN DEL TOKEN
function verificarToken(token) {
  const secreto = process.env.JWT_SECRET;

  if (
    !secreto ||
    secreto.length < 32 ||
    typeof token !== "string" ||
    !token ||
    token.length > 4096
  ) {
    return null;
  }

  const partes = token.split(".");

  if (partes.length !== 2 || !partes[0] || !partes[1]) {
    return null;
  }

  try {
    const firmaEsperada = crypto
      .createHmac("sha256", secreto)
      .update(partes[0])
      .digest();

    const firmaRecibida = Buffer.from(partes[1], "base64url");

    if (
      firmaRecibida.length !== firmaEsperada.length ||
      !crypto.timingSafeEqual(firmaEsperada, firmaRecibida)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(partes[0], "base64url").toString("utf8")
    );

    const ahora = Math.floor(Date.now() / 1000);

    if (
      !payload ||
      !/^[1-9]\d*$/.test(String(payload.sub || "")) ||
      !Number.isSafeInteger(Number(payload.sub)) ||
      !Number.isFinite(payload.iat) ||
      !Number.isFinite(payload.exp) ||
      payload.iat > ahora + 60 ||
      payload.exp <= ahora ||
      payload.exp <= payload.iat
    ) {
      return null;
    }

    return {
      id_usuario: String(payload.sub)
    };
  } catch {
    return null;
  }
}

// AUTENTICACIÓN
async function requireAuth(req, res, next) {
  const encabezado = req.headers.authorization || "";
  const coincidencia = encabezado.match(/^Bearer\s+(.+)$/i);

  if (!coincidencia) {
    return res.status(401).json({
      mensaje: "Se requiere una sesión válida para continuar."
    });
  }

  const usuario = verificarToken(coincidencia[1].trim());

  if (!usuario) {
    return res.status(401).json({
      mensaje: "La sesión no es válida o ha expirado."
    });
  }

  req.usuario = usuario;
  return next();
}

// IDENTIFICACIÓN DE MÓDULOS
const rutasModulo = {
  activos: "INVENTARIO",
  componentes: "COMPONENTES",
  categorias: "CATEGORIAS",
  asignaciones: "ASIGNACIONES",
  software: "SOFTWARE_Y_LICENCIAS",
  "instalaciones-software": "INSTALACIONES_DE_SOFTWARE",
  kardex: "KARDEX",
  auditoria: "AUDITORIA",
  mantenimientos: "MANTENIMIENTO",
  gastos: "GASTOS",
  incidencias: "INCIDENCIAS",
  proveedores: "PROVEEDORES",
  garantias: "GARANTIAS",
  red: "CONFIGURACION_DE_RED",
  colaboradores: "COLABORADORES",
  ubicaciones: "UBICACIONES",
  reportes: "REPORTES",
  configuracion: "CONFIGURACION",
  usuarios: "USUARIOS",
  roles: "ROLES"
};

// RESOLVER EL MÓDULO DE LA RUTA
function resolverModulo(path) {
  const partes = path.split("/").filter(Boolean);

  if (partes[0] === "tablas") {
    const catalogos = {
      "tipos-componentes": "COMPONENTES",
      colaboradores: "COLABORADORES",
      categorias: "CATEGORIAS",
      direcciones: "UBICACIONES",
      departamentos: "UBICACIONES",
      sedes: "UBICACIONES",
      ubicaciones: "UBICACIONES"
    };

    return catalogos[partes[1]] || null;
  }

  if (
    partes[0] === "asignaciones" &&
    partes[1] === "kardex"
  ) {
    return "KARDEX";
  }

  return rutasModulo[partes[0]] || null;
}

// RESOLVER EL CÓDIGO EXACTO DEL PERMISO
function resolverCodigoPermiso(req) {
  const partes = req.path.split("/").filter(Boolean);

  // Las claves de licencia requieren autorización especial.
  if (
    req.method === "GET" &&
    partes[0] === "software" &&
    partes.length === 3 &&
    partes[2] === "clave"
  ) {
    return "INSTALACIONES_SOFTWARE_VER_CLAVES";
  }

  const modulo = resolverModulo(req.path);

  if (!modulo) {
    return null;
  }

  let accion;

  if (["GET", "HEAD"].includes(req.method)) {
    accion = "CONSULTAR";
  } else if (req.method === "POST") {
    accion = "REGISTRAR";
  } else if (["PUT", "PATCH"].includes(req.method)) {
    accion = "EDITAR";
  } else if (req.method === "DELETE") {
    accion = "ELIMINAR";
  } else {
    return null;
  }

  return `${modulo}_${accion}`;
}

// VALIDAR PERMISOS
async function requirePermission(req, res, next) {
  const codigoPermiso = resolverCodigoPermiso(req);

  if (!codigoPermiso) {
    return res.status(403).json({
      mensaje: "La ruta o la operación no tiene un permiso autorizado."
    });
  }

  try {
    const pool = await connectDB();

    const resultado = await pool.request()
      .input("id_usuario", sql.BigInt, req.usuario.id_usuario)
      .input("codigo", sql.NVarChar(150), codigoPermiso)
      .query(`
        SELECT
          CASE WHEN EXISTS (
            SELECT 1
            FROM dbo.SIS_USUARIO u
            INNER JOIN dbo.SIS_COLABORADOR c
              ON c.id_colaborador = u.id_colaborador
            WHERE u.id_usuario = @id_usuario
              AND u.estado_usuario = N'Activo'
              AND c.estado_colaborador = N'Activo'
          ) THEN 1 ELSE 0 END AS usuario_activo,

          CASE WHEN EXISTS (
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
          ) THEN 1 ELSE 0 END AS es_administrador,

          (
            SELECT TOP 1 CAST(up.autorizado AS INT)
            FROM dbo.SIS_USUARIO_PERMISO up
            INNER JOIN dbo.SIS_PERMISO p
              ON p.id_permiso = up.id_permiso
            WHERE up.id_usuario = @id_usuario
              AND p.codigo = @codigo
              AND p.habilitado = 1
            ORDER BY
              up.fecha_asignacion DESC,
              up.id_usuario_permiso DESC
          ) AS permiso_individual,

          CASE WHEN EXISTS (
            SELECT 1
            FROM dbo.SIS_USUARIO_ROL ur
            INNER JOIN dbo.SIS_ROL r
              ON r.id_rol = ur.id_rol
            INNER JOIN dbo.SIS_ROL_PERMISO rp
              ON rp.id_rol = r.id_rol
            INNER JOIN dbo.SIS_PERMISO p
              ON p.id_permiso = rp.id_permiso
            WHERE ur.id_usuario = @id_usuario
              AND ur.estado_asignacion = N'Activo'
              AND (
                ur.fecha_finalizacion IS NULL
                OR ur.fecha_finalizacion > SYSDATETIME()
              )
              AND r.habilitado = 1
              AND rp.autorizado = 1
              AND p.codigo = @codigo
              AND p.habilitado = 1
          ) THEN 1 ELSE 0 END AS autorizado_rol;
      `);

    const fila = resultado.recordset[0] || {};

    if (!fila.usuario_activo) {
      return res.status(401).json({
        mensaje: "El usuario o su colaborador están inactivos."
      });
    }

    // ADMINISTRADOR: AUTORIZACIÓN AUTOMÁTICA
    if (fila.es_administrador) {
      return next();
    }

    const esPermisoEspecial =
      codigoPermiso === "INSTALACIONES_SOFTWARE_VER_CLAVES";

    const tienePermisoIndividual =
      fila.permiso_individual !== null &&
      fila.permiso_individual !== undefined;

    // El permiso especial de claves solo puede concederse individualmente.
    if (esPermisoEspecial) {
      if (
        tienePermisoIndividual &&
        Number(fila.permiso_individual) === 1
      ) {
        return next();
      }

      return res.status(403).json({
        mensaje: "No tienes autorización para visualizar claves de licencia."
      });
    }

    // La autorización individual prevalece sobre la del rol.
    const autorizado = tienePermisoIndividual
      ? Number(fila.permiso_individual) === 1
      : Boolean(fila.autorizado_rol);

    if (autorizado) {
      return next();
    }

    return res.status(403).json({
      mensaje: `No tienes autorización para utilizar el permiso ${codigoPermiso}.`
    });

  } catch (error) {
    console.error(
      "Error al validar permisos:",
      error.message
    );

    return res.status(500).json({
      mensaje: "No fue posible validar los permisos."
    });
  }
}

module.exports = {
  firmarToken,
  verificarToken,
  requireAuth,
  requirePermission
};
