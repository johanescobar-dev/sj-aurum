import { randomBytes, createHash } from "node:crypto";
import { getDb } from "../src/lib/db";
import { accessConfig } from "../src/modules/auth/access-verification";

if (process.env.APP_ENV !== "showcase" || process.env.SHOWCASE_SETUP !== "true" ||
    !new URL(process.env.DATABASE_URL ?? "http://invalid").hostname.endsWith(".neon.tech")) {
  throw new Error("Ejecuta este comando mediante showcase-db.mjs con Neon configurado.");
}
const { ownerEmail } = accessConfig(process.env);
const db = getDb();
try {
  const existing = await db.customer.findUnique({ where: { email: ownerEmail } });
  if (existing) {
    if (!existing.active || existing.role !== "ADMIN" || !existing.verifiedAt || existing.passwordHash !== "access-only") {
      throw new Error("La cuenta existente no es la administradora de Access; no se modificó.");
    }
    console.log("La cuenta administradora de Access ya está preparada.");
  } else {
    await db.customer.create({ data: {
      email: ownerEmail, name: "Administración SJ AURUM", role: "ADMIN",
      verifiedAt: new Date(), passwordHash: "access-only",
      cartSession: { create: {
        tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
        expiresAt: new Date("2100-01-01"),
      } },
    } });
    console.log("Cuenta administradora creada para Cloudflare Access, sin contraseña local.");
  }
} finally { await db.$disconnect(); }
