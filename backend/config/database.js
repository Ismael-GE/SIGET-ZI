
const sql = require("mssql");
const path = require("path");

// CARGAR VARIABLES DESDE backend/.env
require("dotenv").config({
  path: path.resolve(__dirname, "..", ".env"),
});

function leerBooleano(nombre, valorPredeterminado) {
  const valor = process.env[nombre];

  if (valor === undefined || valor.trim() === "") {
    return valorPredeterminado;
  }

  const normalizado = valor.trim().toLowerCase();

  if (["true", "1", "si", "sí"].includes(normalizado)) return true;
  if (["false", "0", "no"].includes(normalizado)) return false;

  throw new Error(
    `El valor de ${nombre} no es válido. Utiliza true o false.`
  );
}

function leerNumero(nombre, valorPredeterminado, minimo, maximo) {
  const valor = process.env[nombre];

  if (valor === undefined || valor.trim() === "") {
    return valorPredeterminado;
  }

  const numero = Number(valor);

  if (
    !Number.isSafeInteger(numero) ||
    numero < minimo ||
    numero > maximo
  ) {
    throw new Error(
      `${nombre} debe ser un número entero entre ${minimo} y ${maximo}.`
    );
  }

  return numero;
}

const servidor = process.env.DB_SERVER?.trim();
const usuario = process.env.DB_USER?.trim();
const password = process.env.DB_PASSWORD;
const instancia = process.env.DB_INSTANCE_NAME?.trim();

const puerto = instancia
  ? undefined
  : leerNumero("DB_PORT", 1433, 1, 65535);

const config = {
  user: usuario,
  password,
  server: servidor,
  ...(puerto ? { port: puerto } : {}),
  database: process.env.DB_DATABASE?.trim() || "SIGET-ZI",

  connectionTimeout: leerNumero(
    "DB_CONNECTION_TIMEOUT",
    30000,
    1000,
    120000
  ),

  requestTimeout: leerNumero(
    "DB_REQUEST_TIMEOUT",
    30000,
    1000,
    120000
  ),

  options: {
    encrypt: leerBooleano("DB_ENCRYPT", false),
    trustServerCertificate: leerBooleano(
      "DB_TRUST_SERVER_CERTIFICATE",
      true
    ),
    enableArithAbort: true,
    ...(instancia ? { instanceName: instancia } : {}),
  },

  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

let poolPromise;

function connectDB() {
  if (!servidor || !usuario || !password) {
    return Promise.reject(
      new Error(
        "Configura DB_SERVER, DB_USER y DB_PASSWORD en backend/.env."
      )
    );
  }

  if (!poolPromise) {
    poolPromise = sql.connect(config).catch((error) => {
      poolPromise = null;
      throw error;
    });
  }

  return poolPromise;
}

module.exports = {
  connectDB,
  sql,
};
