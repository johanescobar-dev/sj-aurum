import "server-only";
import { createHmac } from "node:crypto";
import { getDb } from "../../lib/db";
import { accessConfig, verifyAccessIdentity } from "./access-verification";
import { tokenHash } from "./password";

// An Access token is checked on every protected HTTP request. No browser cookie
// can substitute for that check in showcase mode.
export async function accessSessionToken(assertion: string | null) {
  if (process.env.APP_ENV !== "showcase" || !assertion) return undefined;
  const secret = process.env.CF_ACCESS_SESSION_SECRET ?? "";
  if (!/^[a-f0-9]{64}$/.test(secret)) return undefined;
  let identity;
  try {
    identity = await verifyAccessIdentity(assertion, accessConfig(process.env));
  } catch {
    return undefined;
  }
  const db = getDb();
  const owner = await db.customer.findUnique({ where: { email: identity.email } });
  // Provisioning the owner is an explicit administrative operation, never a
  // side effect of signing in or matching an email header.
  if (!owner?.active || owner.role !== "ADMIN" || !owner.verifiedAt) return undefined;
  const token = createHmac("sha256", secret).update(assertion).digest("hex");
  await db.authSession.upsert({
    where: { tokenHash: tokenHash(token) },
    create: {
      tokenHash: tokenHash(token), customerId: owner.id,
      createdAt: identity.issuedAt, expiresAt: identity.expiresAt,
    },
    // Never slide the one-hour lifetime when the same assertion is reused.
    update: {},
  });
  return token;
}
