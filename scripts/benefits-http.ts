import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getDb } from "../src/lib/db";
import { issueToken, consumeToken } from "../src/modules/auth/service";
import { changeDevelopmentRole } from "../src/modules/admin/local-role";
const dbUrl = new URL(process.env.DATABASE_URL ?? "");
if (
  dbUrl.hostname !== "127.0.0.1" ||
  dbUrl.port !== "55432" ||
  dbUrl.pathname !== "/aurum_dev" ||
  process.env.APP_ENV !== "development"
)
  throw Error("Solo desarrollo local");
const origin = "http://127.0.0.1:3000",
  tag = randomUUID(),
  email = "admin-http-" + tag + "@example.invalid",
  password = "Prueba exclusiva " + randomUUID();
const jar = new Map<string, string>();
async function call(
  path: string,
  method = "GET",
  body?: unknown,
  badOrigin = false,
) {
  const response = await fetch(origin + path, {
    method,
    headers: {
      Origin: badOrigin ? "https://untrusted.invalid" : origin,
      "Content-Type": "application/json",
      Cookie: [...jar].map(([k, v]) => k + "=" + v).join(";"),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0],
      i = pair.indexOf("=");
    jar.set(pair.slice(0, i), pair.slice(i + 1));
  }
  return { status: response.status, data: await response.json() };
}
try {
  assert.equal((await call("/api/privilege")).status, 401);
  assert.equal((await call("/api/privilege", "POST", {})).status, 401);
  assert.equal((await call("/api/privilege", "POST", {}, true)).status, 403);
  assert.equal((await call("/api/admin/benefits")).status, 401);
  assert.equal(
    (await call("/api/admin/benefits", "POST", {}, true)).status,
    403,
  );
  await call("/api/auth/register", "POST", {
    name: "Cliente Beneficios HTTP",
    email,
    password,
    acceptedDemo: true,
  });
  await call("/api/auth/login", "POST", { email, password });
  assert.equal((await call("/api/privilege")).status, 403);
  assert.equal((await call("/api/admin/benefits")).status, 403);
  const link = await issueToken(email, "VERIFY");
  await consumeToken({ token: link!.token }, "VERIFY");
  await call("/api/auth/login", "POST", { email, password });
  const r = await call("/api/privilege");
  assert.equal(r.status, 200);
  assert.equal(r.data.balance, 0);
  assert.equal(r.data.entries.length, 0);
  assert.equal((await call("/api/privilege", "POST", {})).status, 400);
  await changeDevelopmentRole(email, "grant");
  await call("/api/auth/login", "POST", { email, password });
  assert.equal((await call("/api/admin/benefits")).status, 200);
  assert.equal(
    (await call("/api/admin/benefits", "POST", { action: "RULES", data: {} }))
      .status,
    400,
  );
  const page = await fetch(origin + "/admin/beneficios", {
    headers: { Cookie: [...jar].map(([k, v]) => k + "=" + v).join(";") },
  });
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes("AURUM PRIVILEGE"));
  const certificate = await fetch(origin + "/certificados/no-existe");
  assert.ok((await certificate.text()).includes("Certificado privado"));
  console.log(
    "PASS HTTP beneficios: autorización, verificación, origen, validación, privacidad y panel",
  );
} finally {
  await changeDevelopmentRole(email, "revoke").catch(() => {});
  await getDb().$disconnect();
}
