import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export type AccessConfig = { issuer: string; audience: string; ownerEmail: string };
let remote: { issuer: string; keys: JWTVerifyGetKey } | undefined;

export function accessConfig(env: Record<string, string | undefined>): AccessConfig {
  const issuer = env.CF_ACCESS_ISSUER ?? "";
  const audience = env.CF_ACCESS_AUDIENCE ?? "";
  const ownerEmail = (env.SHOWCASE_ADMIN_EMAIL ?? "").trim().toLowerCase();
  if (!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) ||
      !/^[a-f0-9]{64}$/.test(audience) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
    throw new Error("Access configuration is incomplete");
  }
  return { issuer, audience, ownerEmail };
}

export async function verifyAccessIdentity(
  assertion: string,
  config: AccessConfig,
  keys?: JWTVerifyGetKey,
) {
  if (!assertion || assertion.length > 16384) throw new Error("Invalid Access token");
  if (!keys) {
    if (remote?.issuer !== config.issuer) {
      remote = { issuer: config.issuer, keys: createRemoteJWKSet(
        new URL("/cdn-cgi/access/certs", config.issuer),
        { timeoutDuration: 5000, cooldownDuration: 30000 },
      ) };
    }
    keys = remote.keys;
  }
  const { payload } = await jwtVerify(assertion, keys, {
    issuer: config.issuer,
    audience: config.audience,
    algorithms: ["RS256"],
    requiredClaims: ["sub", "email", "iat", "exp"],
    maxTokenAge: "1h",
    clockTolerance: 0,
  });
  if (typeof payload.email !== "string" || payload.email.toLowerCase() !== config.ownerEmail ||
      typeof payload.sub !== "string" || !payload.sub ||
      typeof payload.iat !== "number" || typeof payload.exp !== "number") {
    throw new Error("Access identity is not authorized");
  }
  return {
    email: config.ownerEmail,
    subject: payload.sub,
    issuedAt: new Date(payload.iat * 1000),
    expiresAt: new Date(Math.min(payload.exp, payload.iat + 3600) * 1000),
  };
}
