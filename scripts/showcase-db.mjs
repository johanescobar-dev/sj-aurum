import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { parse } from "dotenv";

const config = parse(readFileSync(new URL("../.env.showcase.local", import.meta.url)));
const database = new URL(config.DATABASE_URL);
if (config.APP_ENV !== "showcase" || database.protocol !== "postgresql:" ||
    !database.hostname.endsWith(".neon.tech") ||
    !["require", "verify-full"].includes(database.searchParams.get("sslmode"))) {
  throw new Error("Se requiere la configuración privada de Neon con TLS para la demo.");
}
const commands = {
  status: ["node_modules/prisma/build/index.js", "migrate", "status"],
  migrate: ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  seed: ["--import", "tsx", "prisma/seed.ts"],
  owner: ["--import", "tsx", "scripts/showcase-owner.ts"],
};
const args = commands[process.argv[2]];
if (!args) throw new Error("Usa status, migrate, seed u owner.");
const result = spawnSync(process.execPath, args, {
  cwd: new URL("../", import.meta.url), encoding: "utf8",
  env: { ...process.env, ...config, SHOWCASE_SETUP: "true" },
});
// Migration tools may echo their datasource; remove private connection values.
let output = (result.stdout ?? "") + (result.stderr ?? "");
for (const value of [config.DATABASE_URL, database.password, decodeURIComponent(database.password), config.CF_ACCESS_SESSION_SECRET]) {
  if (value) output = output.split(value).join("[REDACTED]");
}
process.stdout.write(output);
if (result.error) console.error("No se pudo ejecutar la herramienta de base de datos.");
process.exitCode = result.status ?? 1;
