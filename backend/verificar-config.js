require("dotenv").config();

function configurado(valor) {
  return Boolean(valor && !valor.startsWith("CAMBIAR"));
}

console.log("\n--- VERIFICACIÓN DE BACKEND ---");
console.log("DB_SERVER:", configurado(process.env.DB_SERVER) ? "CONFIGURADO" : "PENDIENTE");
console.log("DB_PORT:", configurado(process.env.DB_PORT) ? "CONFIGURADO" : "PENDIENTE");
console.log("DB_DATABASE:", configurado(process.env.DB_DATABASE) ? "CONFIGURADO" : "PENDIENTE");
console.log("DB_USER:", configurado(process.env.DB_USER) ? "CONFIGURADO" : "PENDIENTE");
console.log("DB_PASSWORD:", configurado(process.env.DB_PASSWORD) ? "CONFIGURADO" : "PENDIENTE");

const jwt = process.env.JWT_SECRET || "";
const aes = process.env.DATA_ENCRYPTION_KEY || "";

console.log("JWT_SECRET:", jwt.length >= 32 ? "CORRECTO" : "PENDIENTE");
console.log("DATA_ENCRYPTION_KEY:", /^[a-fA-F0-9]{64}$/.test(aes) ? "CORRECTO" : "PENDIENTE");
console.log("--------------------------------\n");
