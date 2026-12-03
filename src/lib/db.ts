import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { workerContext } from "./worker-context";

const globalDb = globalThis as unknown as { aurumDb?: PrismaClient };
export function getDb() {
  const scope = workerContext.getStore();
  if (scope) {
    if (!scope.databaseUrl) throw new Error("DATABASE_URL no está configurada");
    // Workers must not reuse a TCP connection created by another request.
    return scope.db ??= new PrismaClient({
      adapter: new PrismaPg({ connectionString: scope.databaseUrl, max: 3 }),
      log: [],
    });
  }
  if (!process.env.DATABASE_URL)
    throw new Error("DATABASE_URL no está configurada");
  if (!globalDb.aurumDb) {
    globalDb.aurumDb = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
      log: [],
    });
  }
  return globalDb.aurumDb;
}
