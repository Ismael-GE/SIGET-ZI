const sql = require("mssql");
require("dotenv").config();

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : (process.env.DB_INSTANCE_NAME ? undefined : 1433),
  database: process.env.DB_DATABASE || "SIGET-ZI",
  connectionTimeout: Number(process.env.DB_CONNECTION_TIMEOUT || 30000),
  requestTimeout: Number(process.env.DB_REQUEST_TIMEOUT || 30000),
  options: {
    encrypt: String(process.env.DB_ENCRYPT || "false").toLowerCase() === "true",
    trustServerCertificate: String(process.env.DB_TRUST_SERVER_CERTIFICATE || "true").toLowerCase() === "true",
    enableArithAbort: true,
    ...(process.env.DB_INSTANCE_NAME ? { instanceName: process.env.DB_INSTANCE_NAME } : {})
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
};

let poolPromise;
function connectDB() {
  if (!process.env.DB_SERVER || !process.env.DB_USER || !process.env.DB_PASSWORD) {
    return Promise.reject(new Error("Configura DB_SERVER, DB_USER y DB_PASSWORD en backend/.env."));
  }
  if (!poolPromise) {
    poolPromise = sql.connect(config).catch((error) => {
      poolPromise = null;
      throw error;
    });
  }
  return poolPromise;
}

module.exports = { connectDB, sql };
