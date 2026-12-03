import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { getDb } from "../src/lib/db";
import {
  createOrder,
  quoteCart,
  setCartQuantity,
  listOrders,
  CommerceError,
} from "../src/modules/commerce/service";
import { showcaseRecipient } from "../src/modules/commerce/showcase";

const env = parse(readFileSync(".env.showcase.local"));
assert.equal(env.APP_ENV, "showcase");
assert.ok(new URL(env.DATABASE_URL).hostname.endsWith(".neon.tech"));
Object.assign(process.env, env, { DEMO_CHECKOUT_ENABLED: "true", SHOWCASE_PAYMENT_PROVIDER: "internal" });
const db = getDb();
const sessions: string[] = [];
try {
  for (let i = 0; i < 2; i++) {
    const session = await db.visitorSession.create({
      data: {
        tokenHash: `test-${randomUUID()}`,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    sessions.push(session.id);
  }
  const variant = await db.variant.findFirstOrThrow({
    where: {
      active: true,
      stock: { gt: 0 },
      product: { active: true, demo: true },
    },
  });
  const rate = await db.shippingRate.findFirstOrThrow({
    where: { active: true, demo: true },
  });
  await setCartQuantity(sessions[0], { variantId: variant.id, quantity: 1 });
  const quote = await quoteCart(sessions[0], { shippingRateId: rate.id });
  const input = {
    shippingRateId: rate.id,
    quoteHash: quote.quoteHash,
    recipient: showcaseRecipient,
    acceptedDemo: true,
    idempotencyKey: randomUUID(),
  };
  await assert.rejects(
    createOrder(sessions[0], {
      ...input,
      recipient: { ...showcaseRecipient, email: "personal@example.com" },
    }),
    (e: unknown) => e instanceof CommerceError && e.code === "DEMO_DATA_ONLY",
  );
  await assert.rejects(
    quoteCart(sessions[0], {
      shippingRateId: rate.id,
      addressId: "someone-else",
    }),
    (e: unknown) => e instanceof CommerceError && e.code === "DEMO_DATA_ONLY",
  );
  await assert.rejects(
    createOrder(sessions[0], { ...input, quoteHash: "0".repeat(64) }),
    (e: unknown) => e instanceof CommerceError && e.code === "QUOTE_CHANGED",
  );
  const order = await createOrder(sessions[0], input);
  assert.equal(order.status, "PAID");
  assert.equal(order.total, quote.total);
  assert.deepEqual(order.recipient, showcaseRecipient);
  assert.equal((await createOrder(sessions[0], input)).id, order.id);
  await assert.rejects(
    createOrder(sessions[0], { ...input, coupon: "DIFFERENT" }),
    (e: unknown) =>
      e instanceof CommerceError && e.code === "IDEMPOTENCY_CONFLICT",
  );
  assert.equal((await listOrders(sessions[1])).length, 0);
  assert.equal((await listOrders(sessions[0])).length, 1);
  const after = await db.variant.findUniqueOrThrow({
    where: { id: variant.id },
  });
  assert.equal(after.stock, variant.stock);
  assert.equal(after.reserved, variant.reserved);
  assert.equal(
    await db.inventoryMovement.count({ where: { orderId: order.id } }),
    0,
  );
  assert.equal(await db.mailOutbox.count({ where: { orderId: order.id } }), 0);
  assert.equal(
    await db.cartItem.count({ where: { sessionId: sessions[0] } }),
    0,
  );
  const payment = await db.payment.findUniqueOrThrow({
    where: { orderId: order.id },
  });
  assert.equal(payment.status, "APPROVED");
  assert.equal(payment.transactionId, null);
  assert.ok(payment.reference.startsWith("DEMO-"));
  process.env.DEMO_CHECKOUT_ENABLED = "false";
  await assert.rejects(
    createOrder(sessions[0], input),
    (e: unknown) => e instanceof CommerceError && e.code === "CHECKOUT_CLOSED",
  );
  console.log(
    "PASS: showcase checkout, fictitious data, totals, replay, ownership, unchanged inventory, no mail and closed switch",
  );
} finally {
  // Delete only fixtures created by this run; never touch visitor or owner data.
  const where = { order: { sessionId: { in: sessions } } };
  await db.shippingEvent.deleteMany({ where });
  await db.payment.deleteMany({ where });
  await db.order.deleteMany({ where: { sessionId: { in: sessions } } });
  await db.visitorSession.deleteMany({ where: { id: { in: sessions } } });
  await db.$disconnect();
}
