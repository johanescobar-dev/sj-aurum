import assert from "node:assert/strict";
const base = "https://sj-aurum.arangoescobarjohansammir.workers.dev";
async function check() {
  const home = await fetch(base, { signal: AbortSignal.timeout(30000) });
  assert.equal(home.status, 200); assert.ok((await home.text()).includes("Compra simulada"));
  const catalog = await fetch(base + "/api/catalog", { signal: AbortSignal.timeout(30000) });
  assert.equal(catalog.status, 200); assert.ok((await catalog.json()).products.length > 0);
  const admin = await fetch(base + "/admin", { redirect: "manual", signal: AbortSignal.timeout(30000) });
  assert.equal(admin.status, 302);
  assert.equal(new URL(admin.headers.get("location")).hostname, "quiet-limit-bfa4.cloudflareaccess.com");
  const api = await fetch(base + "/api/admin/orders", { signal: AbortSignal.timeout(30000) });
  assert.equal(api.status, 401);
}
for (let attempt = 0; ; attempt++) {
  try { await check(); console.log("PASS: public site, catalog and private administration"); break; }
  catch (error) { if (attempt === 2) throw error; await new Promise(r => setTimeout(r, 5000)); }
}
