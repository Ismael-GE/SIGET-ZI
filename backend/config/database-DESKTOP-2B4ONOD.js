
const sql = require("mssql");
require("dotenv").config();

const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_DATABASE,

    options: {
        encrypt: false,
        trustServerCertificate: true
    },

    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

const connectDB = async () => {
    try {
        const pool = await sql.connect(config);

        console.log("¡Conexión exitosa con SQL Server!");
        console.log("Base de datos conectada: SIGET-ZI");

        return pool;

    } catch (error) {
        console.error("Error al conectar con SQL Server:", error.message);
        throw error;
    }
};

module.exports = { connectDB, sql };
