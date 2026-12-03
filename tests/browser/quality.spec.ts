import "dotenv/config";
import { randomUUID } from "node:crypto";
import { getDb } from "../../src/lib/db";
import {
  register,
  login,
  issueToken,
  consumeToken,
} from "../../src/modules/auth/service";
import { changeDevelopmentRole } from "../../src/modules/admin/local-role";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const width of [390, 1440]) {
  test(`accesibilidad, navegación y seguridad a ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const path of [
      "/",
      "/catalogo",
      "/cuenta",
      "/bolsa",
      "/admin",
      "/informacion/garantias",
    ]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["content-security-policy"]).toContain(
        "'nonce-",
      );
      await expect(page.locator("main h1")).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        path,
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      ).toBe(true);
    }
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Saltar al contenido" }),
    ).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test("compra de prueba: producto, bolsa, resumen, reserva y cancelación", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const violations: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      console.error(
        "CSP_BLOCK:" +
          e.blockedURI +
          " source=" +
          e.sourceFile +
          ":" +
          e.lineNumber,
      ),
    );
  });
  page.on("console", (m) => {
    if (m.text().includes("CSP_BLOCK:")) violations.push(m.text());
  });
  // The provider UI is a fixture: no external payment or personal data is submitted.
  await page.route("https://checkout.wompi.co/widget.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.WidgetCheckout = class {
      constructor(options) {
        if (!options.publicKey.startsWith('pub_test_') || options.amountInCents <= 0) throw Error('Invalid Sandbox payment');
      }
      open() { const f=document.createElement('iframe'); f.title='Pago simulado'; f.src='https://checkout.wompi.co/quality-fixture'; document.body.appendChild(f); }
    };`,
    }),
  );
  await page.route("https://checkout.wompi.co/quality-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<html lang='es'><title>Pago de prueba</title><body>Sandbox simulado</body></html>",
    }),
  );
  try {
    await page.goto("/catalogo");
    await page.locator(".product-card h3 a").first().click();
    await expect(
      page.getByRole("button", { name: "Agregar a la bolsa", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Agregar a la bolsa", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "Bolsa, 1 piezas", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Bolsa, 1 piezas", exact: true })
      .click();
    await page.getByRole("link", { name: "Revisar pedido de prueba" }).click();
    const select = page.getByLabel("Ciudad y departamento");
    await expect(select.locator("option").nth(1)).toBeAttached();
    await select.selectOption({ index: 1 });
    await page.getByRole("button", { name: "Revisar resumen" }).click();
    await expect(
      page.getByRole("heading", { name: "Resumen de prueba" }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.getByRole("checkbox").check();
    await page
      .getByRole("button", { name: "Crear reserva de prueba", exact: true })
      .click();
    await expect(page).toHaveURL(/\/pedidos$/);
    await expect(
      page.getByText("Reserva de prueba", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Probar pago con Wompi", exact: true })
      .click();
    await expect(
      page
        .frameLocator('iframe[title="Pago simulado"]')
        .getByText("Sandbox simulado"),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Cancelar reserva", exact: true })
      .click();
    await expect(page.getByText("Cancelado", { exact: true })).toBeVisible();
    expect(violations).toEqual([]);
  } finally {
    // Release any reservation even if an assertion failed. Only this isolated browser's orders.
    const result = await page.request.get("/api/orders");
    if (result.ok())
      for (const order of (await result.json()).orders ?? []) {
        if (order.status === "RESERVED")
          await page.request.post("/api/orders/" + order.id + "/cancel", {
            headers: { Origin: "http://127.0.0.1:3000" },
            data: {},
          });
      }
  }
});

test("accesibilidad del panel con administrador verificado", async ({
  page,
  context,
}) => {
  test.setTimeout(180000);
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    url.hostname !== "127.0.0.1" ||
    url.port !== "55432" ||
    url.pathname !== "/aurum_dev" ||
    process.env.APP_ENV !== "development"
  )
    throw Error("Solo base local de desarrollo");
  const email = "quality-" + randomUUID() + "@example.invalid",
    password = "Quality " + randomUUID();
  const customer = await register({
    name: "Administrador de prueba de calidad",
    email,
    password,
    acceptedDemo: true,
  });
  if (!customer) throw Error("Fixture already exists");
  try {
    const verify = await issueToken(email, "VERIFY");
    if (!verify) throw Error("Missing verification fixture");
    await consumeToken({ token: verify.token }, "VERIFY");
    await changeDevelopmentRole(email, "grant");
    const session = await login({ email, password });
    await context.addCookies([
      {
        name: "aurum_account",
        value: session.token,
        url: "http://127.0.0.1:3000",
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    for (const path of [
      "/admin",
      "/admin/pedidos",
      "/admin/biblioteca",
      "/admin/envios",
      "/admin/comercial",
      "/admin/beneficios",
    ]) {
      const loaded = page.waitForResponse(
        (r) =>
          r.url().includes("/api/admin/") &&
          r.request().method() === "GET" &&
          r.status() === 200,
      );
      await page.goto(path);
      await (await loaded).finished();
      await expect(page.getByText(/^(Cargando|Consultando).*$/)).toHaveCount(0);
      await expect(
        page.getByText("Acceso restringido", { exact: true }),
      ).toHaveCount(0);
      await expect(page.locator("main h1")).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        path,
      ).toEqual([]);
    }
  } finally {
    await getDb().authSession.deleteMany({
      where: { customerId: customer.id },
    });
    await getDb().customer.update({
      where: { id: customer.id },
      data: { active: false, role: "CUSTOMER" },
    });
    await getDb().$disconnect();
  }
});

test("CSP rechaza scripts sin nonce y genera uno distinto por respuesta", async ({
  page,
}) => {
  const first = await page.goto("/");
  const one = first
    ?.headers()
    ["content-security-policy"].match(/'nonce-([^']+)'/)?.[1];
  const second = await page.reload();
  const two = second
    ?.headers()
    ["content-security-policy"].match(/'nonce-([^']+)'/)?.[1];
  expect(one).toBeTruthy();
  expect(two).toBeTruthy();
  expect(one).not.toBe(two);
  // Inject into the HTML response: CDP page.evaluate has debugging privileges and is not an attacker model.
  await page.route("http://127.0.0.1:3000/", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      "</body>",
      '<script id="untrusted-quality">document.documentElement.dataset.untrustedScript="executed"</script></body>',
    );
    await route.fulfill({ response, body });
  });
  await page.goto("/");
  await expect(page.locator("#untrusted-quality")).toHaveCount(1);

  expect(
    await page.locator("html").getAttribute("data-untrusted-script"),
  ).toBeNull();
});
