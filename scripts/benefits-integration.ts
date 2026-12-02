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
} from "../src/modules/auth/service";
import { changeDevelopmentRole } from "../src/modules/admin/local-role";
import {
  setCartQuantity,
  quoteCart,
  createOrder,
  transaction,
} from "../src/modules/commerce/service";
import { updateShipment } from "../src/modules/shipping/service";
import { syncOrderBenefits } from "../src/modules/benefits/lifecycle";
import {
  privilege,
  redeem,
  saveBenefit,
  benefitAdmin,
  certificateForSession,
} from "../src/modules/benefits/service";
const url = new URL(process.env.DATABASE_URL!);
if (url.hostname !== "127.0.0.1" || url.port !== "55432")
  throw Error("Solo PostgreSQL local");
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
  email = "benefits-" + tag + "@example.invalid",
  password = "Prueba " + randomUUID(),
  reason = "Validación de garantías y fidelización";
const original = await db.benefitSettings.findUniqueOrThrow({
  where: { id: "store" },
});
let token = "",
  admin = "",
  count = 0;
const rewardIds: string[] = [];
async function check(name: string, fn: () => Promise<void>) {
  await fn();
  console.log("PASS " + name);
  count++;
}
try {
  const user = await register({
    name: "Cliente Beneficios",
    email,
    password,
    acceptedDemo: true,
  });
  assert.ok(user);
  token = (await login({ email, password })).token;
  await check("autorización y verificación", async () => {
    await assert.rejects(() => privilege(undefined), { code: "AUTH_REQUIRED" });
    await assert.rejects(() => privilege(token), {
      code: "VERIFICATION_REQUIRED",
    });
    await assert.rejects(() => benefitAdmin(token, {}), { code: "FORBIDDEN" });
  });
  const v = await issueToken(email, "VERIFY");
  await consumeToken({ token: v!.token }, "VERIFY");
  await changeDevelopmentRole(email, "grant");
  admin = (await login({ email, password })).token;
  token = admin;
  await saveBenefit(admin, "RULES", {
    ...original,
    loyaltyEnabled: true,
    pesosPerPoint: 10000,
    warrantyDays: 30,
    reason,
  });
  const customer = await db.customer.findUniqueOrThrow({ where: { email } });
  await db.product.create({
    data: {
      id: tag,
      slug: tag,
      name: "Pieza de garantía",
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
          stock: 20,
        },
      },
    },
  });
  await db.shippingRate.create({
    data: { id: tag, department: tag, city: tag, amount: 12000, active: true },
  });
  async function order() {
    await setCartQuantity(customer.cartSessionId, {
      variantId: tag,
      quantity: 1,
    });
    const q = await quoteCart(customer.cartSessionId, { shippingRateId: tag });
    return createOrder(customer.cartSessionId, {
      shippingRateId: tag,
      quoteHash: q.quoteHash,
      idempotencyKey: randomUUID(),
      acceptedDemo: true,
      recipient: {
        name: "Cliente Beneficios",
        email,
        phone: "3000000000",
        address: "Calle ficticia 123",
        additional: "",
      },
    });
  }
  const first = await order();
  await check("sin beneficios para pedidos sin pago", async () => {
    await transaction((tx) => syncOrderBenefits(tx, first.id));
    assert.equal(
      await db.warrantyCertificate.count({ where: { orderId: first.id } }),
      0,
    );
    assert.equal((await privilege(token)).balance, 0);
  });
  const current = await db.benefitSettings.findUniqueOrThrow({
    where: { id: "store" },
  });
  await saveBenefit(admin, "RULES", {
    ...current,
    pesosPerPoint: 100000,
    warrantyTitle: "Nuevas condiciones de prueba",
    reason,
  });
  await db.payment.create({
    data: { orderId: first.id, reference: randomUUID(), status: "APPROVED" },
  });
  await db.order.update({ where: { id: first.id }, data: { status: "PAID" } });
  for (const status of ["PREPARING", "SHIPPED", "DELIVERED"]) {
    const o = await db.order.findUniqueOrThrow({ where: { id: first.id } });
    await updateShipment(admin, first.id, {
      expectedVersion: o.version,
      status,
      carrier: "Transportadora de prueba",
      trackingNumber: "TEST123456",
      note: reason,
    });
  }
  const cert = await db.warrantyCertificate.findUniqueOrThrow({
    where: { orderId: first.id },
  });
  await check(
    "condiciones conservadas, certificado privado y puntos únicos",
    async () => {
      assert.equal(cert.title, original.warrantyTitle);
      assert.ok(cert.expiresAt);
      assert.equal((await privilege(token)).balance, 10);
      assert.equal(
        (await certificateForSession(customer.cartSessionId, cert.id)).id,
        cert.id,
      );
      await assert.rejects(
        () => certificateForSession("otra-sesion", cert.id),
        { code: "NOT_FOUND" },
      );
      await Promise.all([
        transaction((tx) => syncOrderBenefits(tx, first.id)),
        transaction((tx) => syncOrderBenefits(tx, first.id)),
      ]);
      assert.equal((await privilege(token)).balance, 10);
      assert.equal(
        await db.warrantyCertificate.count({ where: { orderId: first.id } }),
        1,
      );
    },
  );
  const rewardData = {
    name: "Recompensa " + tag,
    description: "Detalle ficticio para comprobar canjes",
    points: 8,
    stock: 2,
    active: true,
    reason,
  };
  for (let i = 0; i < 2; i++) {
    const r = (await saveBenefit(admin, "REWARD", {
      ...rewardData,
      name: rewardData.name + i,
    })) as { id: string };
    rewardIds.push(r.id);
  }
  const inputs = rewardIds.map((rewardId) => ({
    rewardId,
    expectedVersion: 0,
    requestKey: randomUUID(),
    acceptedDemo: true as const,
  }));
  let redemptionId = "";
  await check("canjes concurrentes y reintentos", async () => {
    const results = await Promise.allSettled(
      inputs.map((i) => redeem(token, i)),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const winner = results.findIndex((r) => r.status === "fulfilled");
    const won = results[winner] as PromiseFulfilledResult<
      Awaited<ReturnType<typeof redeem>>
    >;
    redemptionId = won.value.id;
    const retry = await redeem(token, inputs[winner]);
    assert.equal(retry.id, redemptionId);
    assert.equal((await privilege(token)).balance, 2);
    await assert.rejects(
      () =>
        redeem(token, {
          ...inputs[winner],
          rewardId: inputs[1 - winner].rewardId,
        }),
      { code: "IDEMPOTENCY_CONFLICT" },
    );
  });
  await check(
    "reembolso único y bloqueo de entrega con saldo negativo",
    async () => {
      await transaction(async (tx) => {
        await tx.order.update({
          where: { id: first.id },
          data: { status: "REFUNDED" },
        });
        await syncOrderBenefits(tx, first.id);
      });
      await transaction((tx) => syncOrderBenefits(tx, first.id));
      assert.equal((await privilege(token)).balance, -8);
      assert.equal(
        (await certificateForSession(customer.cartSessionId, cert.id)).state,
        "REVOKED",
      );
      await assert.rejects(
        () =>
          saveBenefit(admin, "REDEMPTION", {
            id: redemptionId,
            expectedVersion: 0,
            state: "FULFILLED",
            reason,
          }),
        { code: "REDEMPTION_BLOCKED" },
      );
    },
  );
  await check(
    "cancelar canje devuelve puntos y stock una sola vez",
    async () => {
      const row = await db.loyaltyRedemption.findUniqueOrThrow({
        where: { id: redemptionId },
      });
      await saveBenefit(admin, "REDEMPTION", {
        id: redemptionId,
        expectedVersion: 0,
        state: "CANCELLED",
        reason,
      });
      assert.equal((await privilege(token)).balance, 0);
      assert.equal(
        (
          await db.loyaltyReward.findUniqueOrThrow({
            where: { id: row.rewardId },
          })
        ).stock,
        2,
      );
      await assert.rejects(
        () =>
          saveBenefit(admin, "REDEMPTION", {
            id: redemptionId,
            expectedVersion: 0,
            state: "CANCELLED",
            reason,
          }),
        { code: "EDIT_CONFLICT" },
      );
    },
  );
  await check("pedidos anteriores sin beneficios retroactivos", async () => {
    const old = await order();
    await db.order.update({
      where: { id: old.id },
      data: { status: "PAID", shippingStatus: "DELIVERED" },
    });
    await db.$executeRawUnsafe(
      'UPDATE "Order" SET "benefitsSnapshot"=NULL WHERE "id"=$1',
      old.id,
    );
    await db.payment.create({
      data: { orderId: old.id, reference: randomUUID(), status: "APPROVED" },
    });
    await transaction((tx) => syncOrderBenefits(tx, old.id));
    assert.equal(
      await db.warrantyCertificate.count({ where: { orderId: old.id } }),
      0,
    );
    assert.equal((await privilege(token)).balance, 0);
  });
  await check("reglas versionadas y programa pausado", async () => {
    const r = await db.benefitSettings.findUniqueOrThrow({
      where: { id: "store" },
    });
    await saveBenefit(admin, "RULES", { ...r, loyaltyEnabled: false, reason });
    await assert.rejects(() => saveBenefit(admin, "RULES", { ...r, reason }), {
      code: "EDIT_CONFLICT",
    });
    await assert.rejects(
      () => redeem(token, { ...inputs[0], requestKey: randomUUID() }),
      { code: "LOYALTY_PAUSED" },
    );
  });
  console.log(count + " grupos de garantías y fidelización aprobados.");
} finally {
  for (const id of rewardIds)
    await db.loyaltyReward.update({ where: { id }, data: { active: false } });
  const { id, version, ...rest } = original;
  await db.benefitSettings.update({
    where: { id: "store" },
    data: { ...rest, version: { increment: 1 } },
  });
  await changeDevelopmentRole(email, "revoke").catch(() => {});
  await db.$disconnect();
}
