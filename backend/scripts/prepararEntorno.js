const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const backendDir = path.resolve(__dirname, "..");
const envPath = path.join(backendDir, ".env");
const examplePath = path.join(backendDir, ".env.example");

if (!fs.existsSync(envPath)) {
  fs.copyFileSync(examplePath, envPath);
  console.log("Se creó backend/.env a partir de .env.example.");
}

let contenido = fs.readFileSync(envPath, "utf8");
const reemplazos = {
  "CAMBIAR_POR_UN_SECRETO_ALEATORIO_DE_32_CARACTERES_O_MAS": crypto.randomBytes(48).toString("hex"),
  "CAMBIAR_POR_64_CARACTERES_HEXADECIMALES": crypto.randomBytes(32).toString("hex")
};
for (const [marcador, valor] of Object.entries(reemplazos)) {
  contenido = contenido.replace(marcador, valor);
}
fs.writeFileSync(envPath, contenido, { mode: 0o600 });
console.log("Secretos de sesión y cifrado comprobados/generados.");
console.log("Revisa DB_SERVER, DB_PORT, DB_DATABASE, DB_USER y DB_PASSWORD en backend/.env.");
