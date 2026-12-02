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
  for (const kind of ["customers", "coupons", "promotions", "settings"]) {
    assert.equal(
      (await call("/api/admin/commercial?kind=" + kind)).status,
      401,
    );
  }
  assert.equal(
    (await call("/api/admin/commercial", "POST", {}, true)).status,
    403,
  );
  assert.equal((await call("/api/admin/commercial", "POST", {})).status, 401);
  await call("/api/auth/register", "POST", {
    name: "Cliente HTTP comercial",
    email,
    password,
    acceptedDemo: true,
  });
  await call("/api/auth/login", "POST", { email, password });
  assert.equal(
    (await call("/api/admin/commercial?kind=customers")).status,
    403,
  );
  const v = await issueToken(email, "VERIFY");
  await consumeToken({ token: v!.token }, "VERIFY");
  await changeDevelopmentRole(email, "grant");
  await call("/api/auth/login", "POST", { email, password });
  for (const kind of ["customers", "coupons", "promotions", "settings"]) {
    const r = await call("/api/admin/commercial?kind=" + kind);
    assert.equal(r.status, 200);
    assert.ok(!JSON.stringify(r.data).includes("passwordHash"));
    assert.equal(
      (await call("/api/admin/commercial", "POST", { kind, data: {} })).status,
      400,
    );
  }
  assert.equal(
    (await call("/api/admin/commercial?kind=customers&page=0")).status,
    400,
  );
  assert.equal(
    (await call("/api/admin/commercial?kind=customers&id=missing")).status,
    404,
  );
  const page = await fetch(origin + "/admin/comercial", {
    headers: { Cookie: [...jar].map(([k, v]) => k + "=" + v).join(";") },
  });
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes("Configuración comercial"));
  assert.ok(html.includes("Promociones"));
  console.log(
    "PASS HTTP comercial: permisos, origen, validaciones, privacidad y página",
  );
} finally {
  await changeDevelopmentRole(email, "revoke").catch(() => {});
  await getDb().$disconnect();
}
