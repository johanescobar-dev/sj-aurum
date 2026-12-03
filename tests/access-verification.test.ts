import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT, createLocalJWKSet, exportJWK } from "jose";
import { accessConfig, verifyAccessIdentity } from "../src/modules/auth/access-verification";

test("Access rejects missing or unsafe deployment configuration", () => {
  assert.throws(() => accessConfig({}));
  assert.throws(() => accessConfig({ CF_ACCESS_ISSUER: "https://attacker.example", CF_ACCESS_AUDIENCE: "a".repeat(64), SHOWCASE_ADMIN_EMAIL: "owner@example.com" }));
});

test("Access validates signature, issuer, audience, owner and one-hour lifetime", async () => {
  const pair = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(pair.publicKey), kid: "test", alg: "RS256" }] });
  const config = { issuer: "https://test.cloudflareaccess.com", audience: "a".repeat(64), ownerEmail: "owner@example.com" };
  const now = Math.floor(Date.now() / 1000);
  const sign = (overrides: Record<string, unknown> = {}, key = pair.privateKey) => new SignJWT({
    sub: "owner-id", email: config.ownerEmail, iss: config.issuer,
    aud: config.audience, iat: now, exp: now + 7200, ...overrides,
  }).setProtectedHeader({ alg: "RS256", kid: "test" }).sign(key);
  const identity = await verifyAccessIdentity(await sign(), config, keys);
  assert.equal(identity.email, config.ownerEmail);
  assert.equal(identity.expiresAt.getTime(), (now + 3600) * 1000);
  for (const claims of [
    { iss: "https://other.cloudflareaccess.com" },
    { aud: "b".repeat(64) }, { email: "visitor@example.com" },
    { exp: now - 10 }, { iat: now - 3700 }, { nbf: now + 100 },
    { iat: now + 100 }, { sub: "" }, { email: undefined },
  ]) await assert.rejects(() => sign(claims).then(token => verifyAccessIdentity(token, config, keys)));
  await assert.rejects(() => sign({}, other.privateKey).then(token => verifyAccessIdentity(token, config, keys)));
  await assert.rejects(() => verifyAccessIdentity("x".repeat(16385), config, keys));
  await assert.rejects(() => verifyAccessIdentity("forged.header.payload", config, keys));
});
