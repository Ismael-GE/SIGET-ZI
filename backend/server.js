const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB } = require("./config/database");
const tablasRoutes = require("./routes/tablas.routes");
const activosRoutes = require("./routes/activos.routes");
const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/tablas", tablasRoutes);
app.use("/api/activos", activosRoutes);
// Ruta principal de prueba
app.get("/", (req, res) => {
    res.send("Backend de SIGET-ZI funcionando correctamente");
});

// Puerto del servidor
const PORT = process.env.PORT || 3000;

// Iniciar servidor y conectar base de datos
const startServer = async () => {
    try {
        await connectDB();

        app.listen(PORT, () => {
            console.log(`Servidor SIGET-ZI funcionando en http://localhost:${PORT}`);
        });

    } catch (error) {
        console.error("No se pudo iniciar SIGET-ZI por un error de conexión.");
    }
};

startServer();
