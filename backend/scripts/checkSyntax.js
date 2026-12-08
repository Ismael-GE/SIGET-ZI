const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const roots = ["routes", "middleware", "config", "scripts"];
let files = ["server.js"];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith(".js") && entry.name !== "checkSyntax.js") files.push(full);
  }
}
for (const dir of roots) if (fs.existsSync(dir)) walk(dir);
let errors = 0;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    errors++;
    process.stderr.write(`\n${file}\n${result.stderr || result.stdout}`);
  }
}
console.log(`Backend syntax: ${files.length - errors}/${files.length} archivos correctos.`);
process.exitCode = errors ? 1 : 0;
