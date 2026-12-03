import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "dotenv";
import { getDb } from "../src/lib/db";
import { catalog } from "../src/modules/commerce/service";
const config = parse(readFileSync(".env.showcase.local"));
if (config.APP_ENV !== "showcase" || !new URL(config.DATABASE_URL).hostname.endsWith(".neon.tech")) throw Error("Showcase Neon configuration required");
Object.assign(process.env, config);
const db = getDb();
try {
  const snapshot = {
    catalog: await catalog(),
    "store-header": await db.commercialSettings.findUnique({ where: { id: "store" }, select: { announcement: true, storeName: true, contactEmail: true, contactPhone: true } }),
    collections: await db.collection.findMany({ where: { active: true }, select: { id: true, name: true, slug: true, description: true }, orderBy: { name: "asc" } }),
  };
  writeFileSync("src/modules/catalog/showcase-public.json", JSON.stringify(snapshot, null, 2) + "\n");
  console.log("Public catalog snapshot generated; no customer, session or order records.");
} finally { await db.$disconnect(); }
