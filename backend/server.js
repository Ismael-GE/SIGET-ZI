
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB, sql } = require("./config/database");
const {
  requireAuth,
  requirePermission,
} = require("./middleware/auth.middleware");

const app = express();

app.disable("x-powered-by");

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN
      ? process.env.FRONTEND_ORIGIN.split(",").map((v) => v.trim())
      : true,
  })
);

app.use(express.json({ limit: "1mb" }));

// ======================================================
// RUTAS PÚBLICAS
// ======================================================

// Comprobar que la API está activa.
app.get("/", (_req, res) => {
  res.json({
    sistema: "SIGET-ZI",
    api: "activa",
  });
});

// Comprobar conexión con SQL Server.
app.get("/api/health", async (_req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        DB_NAME() AS base_datos,
        SYSDATETIME() AS fecha_servidor;
    `);

    return res.json({
      api: "activa",
      sql_server: "conectado",
      ...result.recordset[0],
    });
  } catch (error) {
    return res.status(503).json({
      api: "activa",
      sql_server: "no_conectado",
      mensaje: error.message,
    });
  }
});

// ======================================================
// AUTENTICACIÓN Y AUDITORÍA GENERAL
// ======================================================

// Login y validación de sesión.
app.use("/api/auth", require("./routes/auth.routes"));

// El resto de la API requiere autenticación y permisos.
app.use(
  "/api",
  requireAuth,
  requirePermission,
  async (req, res, next) => {
    // Registrar únicamente operaciones que modifican información.
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      return next();
    }

    // Registrar la actividad cuando termine la respuesta.
    res.on("finish", async () => {
      try {
        const pool = await connectDB();

        const partes = req.originalUrl
          .split("?")[0]
          .split("/")
          .filter(Boolean);

        const modulo = (partes[1] || "SIGET-ZI").slice(0, 80);

        const tabla = (partes[1] || "").slice(0, 128) || null;

        const accion = `${req.method} ${partes.slice(2).join("/")}`.slice(
          0,
          100
        );

        // Recuperar el ID directamente de la URL.
        const idAfectado = /^\d+$/.test(partes[2] || "")
          ? Number(partes[2])
          : null;

        await pool
          .request()
          .input("id_usuario", sql.BigInt, req.usuario.id_usuario)
          .input("modulo", sql.NVarChar(80), modulo)
          .input("accion", sql.NVarChar(100), accion)
          .input("tabla", sql.NVarChar(128), tabla)
          .input("id", sql.BigInt, idAfectado)
          .input(
            "descripcion",
            sql.NVarChar(1000),
            `HTTP ${req.method} ${req.originalUrl}`.slice(0, 1000)
          )
          .input(
            "resultado",
            sql.NVarChar(30),
            res.statusCode < 400 ? "Correcto" : "Error"
          )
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
          "No fue posible guardar auditoría:",
          error.message
        );
      }
    });

    next();
  }
);

// ======================================================
// RUTAS DE LA API
// ======================================================

app.use("/api/tablas", require("./routes/tablas.routes"));
app.use("/api/activos", require("./routes/activos.routes"));
app.use("/api/proveedores", require("./routes/proveedores.routes"));
app.use("/api/roles", require("./routes/roles.routes"));
app.use("/api/garantias", require("./routes/garantias.routes"));

app.use("/api/mantenimientos", require("./routes/mantenimientos.routes"));
app.use("/api/incidencias", require("./routes/incidencias.routes"));
app.use("/api/gastos", require("./routes/gastos.routes"));
app.use("/api/asignaciones", require("./routes/asignaciones.routes"));
app.use("/api/componentes", require("./routes/componentes.routes"));
app.use("/api/categorias", require("./routes/categorias.routes"));

app.use(
  "/api/instalaciones-software",
  require("./routes/instalacionesSoftware.routes")
);

app.use("/api/software", require("./routes/software.routes"));
app.use("/api/red", require("./routes/red.routes"));
app.use("/api/colaboradores", require("./routes/colaboradores.routes"));
app.use("/api/ubicaciones", require("./routes/ubicaciones.routes"));
app.use("/api/usuarios", require("./routes/usuarios.routes"));
app.use("/api/auditoria", require("./routes/auditoria.routes"));
app.use("/api/reportes", require("./routes/reportes.routes"));
app.use("/api/configuracion", require("./routes/configuracion.routes"));

// ======================================================
// MANEJO GENERAL DE ERRORES
// ======================================================

app.use((err, _req, res, _next) => {
  console.error("Error no controlado:", err);

  res.status(500).json({
    mensaje: "Error interno del servidor.",
  });
});

// ======================================================
// INICIO DEL SERVIDOR
// ======================================================

const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`SIGET-ZI API escuchando en http://localhost:${PORT}`);

  connectDB()
    .then(() => {
      console.log("Conexión inicial con SQL Server establecida.");
    })
    .catch((error) => {
      console.error(
        "SQL Server todavía no está disponible:",
        error.message
      );
    });
});

module.exports = app;
