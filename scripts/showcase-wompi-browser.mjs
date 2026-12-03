import { chromium, expect } from "@playwright/test";
const base = process.env.SHOWCASE_URL;
if (!base || new URL(base).protocol !== "https:")
  throw Error("Set SHOWCASE_URL to the HTTPS Sandbox demo.");
const webhookOnly = process.env.WOMPI_WEBHOOK_ONLY === "true";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const c = await b.newContext({
      storageState: "work/wompi-browser-state.json",
    }),
    p = await c.newPage();
  p.setDefaultTimeout(60000);
  if (webhookOnly) await p.route("**/api/payments/sync", (r) => r.abort());
  await p.goto(base + "/pedidos");
  await p
    .getByRole("button", { name: "Probar pago con Wompi", exact: true })
    .first()
    .click();
  const f = p.frameLocator("iframe").first();
  await expect(f.getByText("MODO DE PRUEBAS", { exact: true })).toBeVisible({
    timeout: 60000,
  });
  await f.getByText("Tarjeta débito o crédito", { exact: true }).click();
  await f
    .locator("button")
    .filter({ hasText: "Continuar con tu pago" })
    .click();
  await f.locator("input[name=cardNumber]").fill("4242424242424242");
  await f.locator("select[name=expirationMonth]").selectOption({ label: "12" });
  await f.locator("select[name=expirationYear]").selectOption({ label: "30" });
  await f.locator("input[name=code]").fill("123");
  await f.locator("input[name=cardHolder]").fill("Cliente de ejemplo");
  await f.locator("#legalDocument").check();
  await f.locator("#acceptance").click();
  await f.locator("#acceptancePersonal").click();
  await f
    .locator("button")
    .filter({ hasText: "Continuar con tu pago" })
    .click();
  await expect(f.getByText("¡Pago aprobado!", { exact: true })).toBeVisible({
    timeout: 60000,
  });
  console.log("Provider APPROVED");
  if (!webhookOnly)
    await f.getByText("Volver al comercio", { exact: true }).click();
  for (let i = 0; i < 12; i++) {
    const r = await c.request.get(base + "/api/orders");
    const data = await r.json();
    const order = data.orders[0];
    console.log(
      JSON.stringify({ status: order.status, payment: order.payment?.status }),
    );
    if (order.status === "PAID") {
      console.log(
        webhookOnly
          ? "PASS: webhook confirmed without browser sync"
          : "PASS: customer return confirmed server-verified Sandbox payment",
      );
      await p.screenshot({ path: "work/wompi-approved.png" });
      process.exitCode = 0;
      break;
    }
    if (i === 11)
      throw Error(
        "Order confirmation did not arrive during the polling window",
      );
    await p.waitForTimeout(10000);
  }
} finally {
  await b.close();
}
