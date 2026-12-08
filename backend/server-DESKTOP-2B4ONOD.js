
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB } = require("./config/database");

const tablasRoutes = require("./routes/tablas.routes");
const activosRoutes = require("./routes/activos.routes");
const authRoutes = require("./routes/auth.routes");
const proveedoresRoutes = require("./routes/proveedores.routes");
const rolesRoutes = require("./routes/roles.routes");
const garantiasRoutes = require("./routes/garantias.routes");
const mantenimientosRoutes = require("./routes/mantenimientos.routes");
const incidenciasRoutes = require("./routes/incidencias.routes");
const gastosRoutes = require("./routes/gastos.routes");
const asignacionesRoutes = require("./routes/asignaciones.routes");
const componentesRoutes = require("./routes/componentes.routes");
const categoriasRoutes = require("./routes/categorias.routes");

const app = express();

// Configuración general
app.use(cors());
app.use(express.json());

// Rutas del sistema
app.use("/api/tablas", tablasRoutes);
app.use("/api/activos", activosRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/proveedores", proveedoresRoutes);
app.use("/api/roles", rolesRoutes);
app.use("/api/garantias", garantiasRoutes);
app.use("/api/mantenimientos", mantenimientosRoutes);
app.use("/api/incidencias", incidenciasRoutes);
app.use("/api/gastos", gastosRoutes);
app.use("/api/asignaciones", asignacionesRoutes);
app.use("/api/componentes", componentesRoutes);
app.use("/api/categorias", categoriasRoutes);

// Ruta principal de prueba
app.get("/", (req, res) => {
    res.send("Backend de SIGET-ZI funcionando correctamente");
});

// Ruta temporal para comprobar proveedores
app.get("/api/proveedores/prueba", (req, res) => {
    res.json({
        mensaje: "La ruta de proveedores está cargada correctamente."
    });
});

// Puerto del servidor
const PORT = process.env.PORT || 3000;

// Iniciar servidor y conectar base de datos
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Servidor SIGET-ZI funcionando en http://localhost:${PORT}`);
            console.log("Ruta de autenticación disponible en /api/auth/login");
            console.log("Ruta de proveedores disponible en /api/proveedores");
            console.log("Ruta de categorías disponible en /api/categorias");
        });

    } catch (error) {
        console.error("No se pudo iniciar SIGET-ZI:", error.message);
    }
};

startServer();
