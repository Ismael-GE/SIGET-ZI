
const crypto = require("crypto");
const { connectDB, sql } = require("../config/database");

function firmarToken(usuario) {
  const secreto = process.env.JWT_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new Error("JWT_SECRET debe contener al menos 32 caracteres.");
  }

  const payload = Buffer.from(JSON.stringify({
    sub: String(usuario.id_usuario),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + Number(process.env.SESSION_TTL_SECONDS || 28800)
  })).toString("base64url");

  const firma = crypto.createHmac("sha256", secreto).update(payload).digest("base64url");
  return `${payload}.${firma}`;
}

function verificarToken(token) {
  const secreto = process.env.JWT_SECRET;
  if (!secreto || !token) return null;

  const partes = token.split(".");
  if (partes.length !== 2) return null;

  const esperada = crypto.createHmac("sha256", secreto).update(partes[0]).digest();
  let recibida;

  try {
    recibida = Buffer.from(partes[1], "base64url");
  } catch {
    return null;
  }

  if (recibida.length !== esperada.length || !crypto.timingSafeEqual(recibida, esperada)) return null;

  try {
    const payload = JSON.parse(Buffer.from(partes[0], "base64url").toString("utf8"));
    if (!payload.sub || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return { id_usuario: String(payload.sub) };
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const usuario = verificarToken(token);

  if (!usuario) {
    return res.status(401).json({ mensaje: "La sesión no es válida o ha expirado." });
  }

  req.usuario = usuario;
  return next();
}

const rutasModulo = {
  activos: "Inventario",
  componentes: "Componentes",
  categorias: "Categorias",
  asignaciones: "Asignaciones",
  software: "Software y licencias",
  "instalaciones-software": "Instalaciones de software",
  kardex: "Kardex",
  auditoria: "Auditoria",
  mantenimientos: "Mantenimiento",
  gastos: "Gastos",
  incidencias: "Incidencias",
  proveedores: "Proveedores",
  garantias: "Garantias",
  red: "Configuracion de red",
  colaboradores: "Colaboradores",
  ubicaciones: "Ubicaciones",
  reportes: "Reportes",
  configuracion: "Configuracion",
  usuarios: "Usuarios",
  roles: "Roles"
};

function resolverModulo(path) {
  const partes = path.split("/").filter(Boolean);

  if (partes[0] === "tablas") {
    if (partes[1] === "tipos-componentes") return "Componentes";
    if (partes[1] === "colaboradores") return "Colaboradores";
    if (partes[1] === "categorias") return "Categorias";
    return "Ubicaciones";
  }

  if (partes[0] === "asignaciones" && partes[1] === "kardex") {
    return "Kardex";
  }

  return rutasModulo[partes[0]] || null;
}

async function requirePermission(req, res, next) {
  const modulo = resolverModulo(req.path);

  // El administrador principal conserva el acceso especial a Colaboradores.
  if (
    String(req.usuario.id_usuario) === "1" &&
    modulo === "Colaboradores"
  ) {
    return next();
  }

  if (!modulo) return next();

  const accion = req.method === "GET" || req.method === "HEAD" ? "Consultar"
    : req.method === "POST" ? "Registrar"
    : ["PUT", "PATCH"].includes(req.method) ? "Editar"
    : req.method === "DELETE" ? "Eliminar" : null;

  if (!accion) {
    return res.status(405).json({ mensaje: "Operación no permitida." });
  }

  try {
    const pool = await connectDB();

    const resultado = await pool.request()
      .input("id_usuario", sql.BigInt, req.usuario.id_usuario)
      .input("modulo", sql.NVarChar(80), modulo)
      .input("accion", sql.NVarChar(100), accion)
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
              AND (ur.fecha_finalizacion IS NULL
                OR ur.fecha_finalizacion > SYSDATETIME())
              AND r.habilitado = 1
              AND r.nombre = N'Administrador'
          ) THEN 1 ELSE 0 END AS es_administrador,

          (
            SELECT TOP 1 CAST(up.autorizado AS INT)
            FROM dbo.SIS_USUARIO_PERMISO up
            INNER JOIN dbo.SIS_PERMISO p
              ON p.id_permiso = up.id_permiso
            WHERE up.id_usuario = @id_usuario
              AND p.modulo = @modulo
              AND p.nombre = @accion
              AND p.habilitado = 1
            ORDER BY up.fecha_asignacion DESC,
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
              AND (ur.fecha_finalizacion IS NULL
                OR ur.fecha_finalizacion > SYSDATETIME())
              AND r.habilitado = 1
              AND rp.autorizado = 1
              AND p.modulo = @modulo
              AND p.nombre = @accion
              AND p.habilitado = 1
          ) THEN 1 ELSE 0 END AS autorizado_rol;
      `);

    const fila = resultado.recordset[0] || {};

    if (!fila.usuario_activo) {
      return res.status(401).json({
        mensaje: "El usuario o su colaborador están inactivos."
      });
    }

    if (fila.es_administrador) {
      return next();
    }

    // Si existe un permiso individual, tiene prioridad sobre el permiso del rol.
    // autorizado = 1 permite; autorizado = 0 deniega.
    const tienePermisoIndividual =
      fila.permiso_individual !== null &&
      fila.permiso_individual !== undefined;

    const autorizado = tienePermisoIndividual
      ? Number(fila.permiso_individual) === 1
      : Boolean(fila.autorizado_rol);

    if (autorizado) {
      return next();
    }

    return res.status(403).json({
      mensaje: `No tienes permiso para ${accion.toLowerCase()} en ${modulo}.`
    });

  } catch (error) {
    console.error("Error al validar permisos:", error.message);
    return res.status(500).json({
      mensaje: "No fue posible validar los permisos."
    });
  }
}

module.exports = { firmarToken, requireAuth, requirePermission };
