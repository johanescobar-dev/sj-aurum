import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { getDb } from "../src/lib/db";
import {
  register,
  login,
  issueToken,
  consumeToken,
  authenticate,
} from "../src/modules/auth/service";
import { changeDevelopmentRole } from "../src/modules/admin/local-role";
import {
  listCommercial,
  saveCommercial,
} from "../src/modules/admin/commercial-service";
import {
  setCartQuantity,
  quoteCart,
  createOrder,
} from "../src/modules/commerce/service";
const url = new URL(process.env.DATABASE_URL!);
if (url.hostname !== "127.0.0.1" || url.port !== "55432")
  throw Error("Solo base local");
url.pathname = "/aurum_test";
process.env.DATABASE_URL = url.href;
process.env.APP_ENV = "development";
process.env.DEMO_CHECKOUT_ENABLED = "true";
process.env.MAIL_PROVIDER = "local";
const m = spawnSync(
  process.execPath,
  ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  { env: process.env, stdio: "inherit", windowsHide: true },
);
if (m.status !== 0) throw Error("Migration failed");
const db = getDb(),
  tag = randomUUID(),
  email = "commercial-" + tag + "@example.invalid",
  password = "Pruebas " + randomUUID(),
  reason = "Verificación de gestión comercial";
let token = "",
  count = 0;
const savedSettings = await db.commercialSettings.findUniqueOrThrow({
  where: { id: "store" },
});
const promoIds: string[] = [];
async function check(name: string, fn: () => Promise<void>) {
  await fn();
  console.log("PASS " + name);
  count++;
}
try {
  await register({
    name: "Admin comercial",
    email,
    password,
    acceptedDemo: true,
  });
  const customerToken = (await login({ email, password })).token;
  await check("permisos y paginación", async () => {
    await assert.rejects(
      () => listCommercial(undefined, { kind: "customers" }),
      { code: "AUTH_REQUIRED" },
    );
    await assert.rejects(
      () => listCommercial(customerToken, { kind: "customers" }),
      { code: "FORBIDDEN" },
    );
  });
  const verification = await issueToken(email, "VERIFY");
  await consumeToken({ token: verification!.token }, "VERIFY");
  await changeDevelopmentRole(email, "grant");
  token = (await login({ email, password })).token;
  const clientEmail = "client-" + tag + "@example.invalid";
  const client = await register({
    name: "Cliente comercial",
    email: clientEmail,
    password,
    acceptedDemo: true,
  });
  assert.ok(client);
  const session = (await login({ email: clientEmail, password })).token;
  const reset = await issueToken(clientEmail, "RESET");
  await check("privacidad, suspensión y reactivación de clientes", async () => {
    const result = await listCommercial(token, {
      kind: "customers",
      query: clientEmail,
    });
    assert.ok("rows" in result);
    assert.equal(result.rows!.length, 1);
    assert.ok(!JSON.stringify(result).includes("passwordHash"));
    assert.ok(!JSON.stringify(result).includes("tokenHash"));
    await saveCommercial(token, "customers", {
      id: client.id,
      expectedVersion: 0,
      active: false,
      adminNote: "Seguimiento de prueba",
      reason,
    });
    assert.equal(await authenticate(session), null);
    await assert.rejects(() => login({ email: clientEmail, password }));
    await assert.rejects(() =>
      consumeToken(
        { token: reset!.token, password: "Nueva contraseña de prueba" },
        "RESET",
      ),
    );
    await assert.rejects(
      () =>
        saveCommercial(token, "customers", {
          id: client.id,
          expectedVersion: 0,
          active: true,
          adminNote: "",
          reason,
        }),
      { code: "EDIT_CONFLICT" },
    );
    await saveCommercial(token, "customers", {
      id: client.id,
      expectedVersion: 1,
      active: true,
      adminNote: "",
      reason,
    });
    assert.ok((await login({ email: clientEmail, password })).token);
    const admin = await db.customer.findUniqueOrThrow({ where: { email } });
    await assert.rejects(
      () =>
        saveCommercial(token, "customers", {
          id: admin.id,
          expectedVersion: 0,
          active: false,
          adminNote: "",
          reason,
        }),
      { code: "ADMIN_PROTECTED" },
    );
  });
  const code = "QA_" + tag.slice(0, 8).toUpperCase(),
    period = {
      startsAt: new Date(Date.now() - 60000).toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
  const coupon = {
    code,
    percent: 15,
    minimum: 0,
    usageLimit: 3,
    active: true,
    ...period,
    reason,
  };
  await check(
    "cupones: validación, unicidad y edición concurrente",
    async () => {
      await assert.rejects(() =>
        saveCommercial(token, "coupons", { ...coupon, percent: 101 }),
      );
      await saveCommercial(token, "coupons", coupon);
      await assert.rejects(() => saveCommercial(token, "coupons", coupon), {
        code: "EDIT_CONFLICT",
      });
      const results = await Promise.allSettled([
        saveCommercial(token, "coupons", {
          ...coupon,
          expectedVersion: 0,
          percent: 15,
        }),
        saveCommercial(token, "coupons", {
          ...coupon,
          expectedVersion: 0,
          percent: 20,
        }),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    },
  );
  const c = await db.coupon.findUniqueOrThrow({ where: { code } });
  await saveCommercial(token, "coupons", {
    ...coupon,
    expectedVersion: c.version,
  });
  const sessionRow = await db.visitorSession.create({
    data: {
      tokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
  await db.product.create({
    data: {
      id: tag,
      slug: tag,
      name: "Producto comercial",
      category: "Cadenas",
      description: "Prueba",
      image: "/images/product-1.jpg",
      gallery: [],
      active: true,
      variants: {
        create: {
          id: tag,
          sku: tag,
          label: "Prueba",
          price: 100000,
          stock: 10,
        },
      },
    },
  });
  await db.shippingRate.create({
    data: { id: tag, department: tag, city: tag, amount: 10000, active: true },
  });
  await setCartQuantity(sessionRow.id, { variantId: tag, quantity: 1 });
  const promotion = {
    name: "Promoción " + tag,
    percent: 20,
    minimum: 0,
    active: true,
    ...period,
    reason,
  };
  const created = (await saveCommercial(token, "promotions", promotion)) as {
    id: string;
    version: number;
  };
  promoIds.push(created.id);
  await check(
    "promoción automática, cupón sin acumulación y resumen invalidado",
    async () => {
      const automatic = await quoteCart(sessionRow.id, { shippingRateId: tag });
      assert.equal(automatic.discount, 20000);
      assert.equal(automatic.promotionLabel, promotion.name);
      const withCoupon = await quoteCart(sessionRow.id, {
        shippingRateId: tag,
        coupon: code,
      });
      assert.equal(withCoupon.discount, 15000);
      assert.equal(withCoupon.promotionLabel, "");
      await saveCommercial(token, "promotions", {
        ...promotion,
        id: created.id,
        expectedVersion: 0,
        name: "Nuevo nombre " + tag,
      });
      await assert.rejects(
        () =>
          createOrder(sessionRow.id, {
            shippingRateId: tag,
            quoteHash: automatic.quoteHash,
            idempotencyKey: randomUUID(),
            acceptedDemo: true,
            recipient: {
              name: "Cliente Pruebas",
              email: clientEmail,
              phone: "3000000000",
              address: "Calle ficticia 123",
              additional: "",
            },
          }),
        { code: "QUOTE_CHANGED" },
      );
      const next = await quoteCart(sessionRow.id, {
        shippingRateId: tag,
        coupon: code,
      });
      await createOrder(sessionRow.id, {
        shippingRateId: tag,
        coupon: code,
        quoteHash: next.quoteHash,
        idempotencyKey: randomUUID(),
        acceptedDemo: true,
        recipient: {
          name: "Cliente Pruebas",
          email: clientEmail,
          phone: "3000000000",
          address: "Calle ficticia 123",
          additional: "",
        },
      });
      const used = await db.coupon.findUniqueOrThrow({ where: { code } });
      assert.equal(used.used, 1);
      await assert.rejects(() =>
        saveCommercial(token, "coupons", {
          ...coupon,
          expectedVersion: used.version,
          usageLimit: 0,
        }),
      );
    },
  );
  await setCartQuantity(sessionRow.id, { variantId: tag, quantity: 1 });
  await check("fechas futuras y expiración de descuentos", async () => {
    const v = await db.coupon.findUniqueOrThrow({ where: { code } });
    await saveCommercial(token, "coupons", {
      ...coupon,
      expectedVersion: v.version,
      startsAt: new Date(Date.now() + 3600000).toISOString(),
    });
    await assert.rejects(
      () => quoteCart(sessionRow.id, { shippingRateId: tag, coupon: code }),
      { code: "INVALID_COUPON" },
    );
    await saveCommercial(token, "promotions", {
      ...promotion,
      id: created.id,
      expectedVersion: 1,
      active: false,
    });
    assert.equal(
      (await quoteCart(sessionRow.id, { shippingRateId: tag })).discount,
      0,
    );
  });
  await check("configuración comercial y mínimo de compra", async () => {
    const { id, version, ...values } = savedSettings;
    await saveCommercial(token, "settings", {
      ...values,
      expectedVersion: version,
      minimumOrder: 200000,
      announcement: "Anuncio de prueba",
      reason,
    });
    await assert.rejects(
      () => quoteCart(sessionRow.id, { shippingRateId: tag }),
      { code: "MINIMUM_ORDER" },
    );
    await assert.rejects(
      () =>
        saveCommercial(token, "settings", {
          ...values,
          expectedVersion: version,
          reason,
        }),
      { code: "EDIT_CONFLICT" },
    );
    await saveCommercial(token, "settings", {
      ...values,
      expectedVersion: version + 1,
      reason,
    });
  });
  await check("auditoría persistida", async () => {
    assert.ok(
      await db.adminAudit.count({
        where: { entityId: code, action: "COMMERCIAL_COUPONS" },
      }),
    );
  });
  console.log(count + " grupos de administración comercial aprobados.");
} finally {
  for (const id of promoIds)
    await db.promotion.update({ where: { id }, data: { active: false } });
  const { id, version, ...values } = savedSettings;
  await db.commercialSettings.update({
    where: { id: "store" },
    data: { ...values, version: { increment: 1 } },
  });
  await changeDevelopmentRole(email, "revoke").catch(() => {});
  await db.$disconnect();
}
