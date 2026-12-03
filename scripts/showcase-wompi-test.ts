import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { getDb } from "../src/lib/db";
import {
  createOrder,
  quoteCart,
  setCartQuantity,
  CommerceError,
} from "../src/modules/commerce/service";
import {
  startPayment,
  applyTransaction,
} from "../src/modules/payments/service";
import { showcaseRecipient } from "../src/modules/commerce/showcase";
const config = parse(readFileSync(".env.showcase.local"));
assert.equal(config.APP_ENV, "showcase");
assert.ok(new URL(config.DATABASE_URL).hostname.endsWith(".neon.tech"));
Object.assign(process.env, config, {
  DEMO_CHECKOUT_ENABLED: "true",
  SHOWCASE_PAYMENT_PROVIDER: "wompi",
  WOMPI_ENVIRONMENT: "sandbox",
  WOMPI_PUBLIC_KEY: "pub_test_fixture",
  WOMPI_PRIVATE_KEY: "prv_test_fixture",
  WOMPI_INTEGRITY_SECRET: "test_integrity_fixture",
  WOMPI_EVENTS_SECRET: "test_events_fixture",
});
const db = getDb();
const session = await db.visitorSession.create({
  data: {
    tokenHash: `test-${randomUUID()}`,
    expiresAt: new Date(Date.now() + 3600000),
  },
});
try {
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
  for (const scenario of ["approved", "declined", "expired"] as const) {
    await setCartQuantity(session.id, { variantId: variant.id, quantity: 1 });
    const q = await quoteCart(session.id, { shippingRateId: rate.id });
    const input = {
      shippingRateId: rate.id,
      quoteHash: q.quoteHash,
      recipient: showcaseRecipient,
      acceptedDemo: true,
      idempotencyKey: randomUUID(),
    };
    const order = await createOrder(session.id, input);
    assert.equal(order.status, "RESERVED");
    assert.ok(order.number.startsWith("DEMO-WOMPI-"));
    assert.equal((await createOrder(session.id, input)).id, order.id);
    const start = await startPayment(session.id, order.id);
    assert.equal(start.widget.publicKey, "pub_test_fixture");
    assert.equal(
      (await startPayment(session.id, order.id)).widget.reference,
      start.widget.reference,
    );
    const data = {
      id: `fixture-${randomUUID()}`,
      reference: start.widget.reference,
      amount_in_cents: order.total * 100,
      currency: "COP" as const,
      status: "APPROVED" as const,
    };
    await assert.rejects(
      applyTransaction({ ...data, amount_in_cents: data.amount_in_cents + 1 }),
      (e: unknown) =>
        e instanceof CommerceError && e.code === "PAYMENT_MISMATCH",
    );
    await assert.rejects(
      applyTransaction(data, "another-session"),
      (e: unknown) => e instanceof CommerceError && e.code === "NOT_FOUND",
    );
    if (scenario === "expired")
      await db.order.update({
        where: { id: order.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    const final = {
      ...data,
      status:
        scenario === "declined" ? ("DECLINED" as const) : ("APPROVED" as const),
    };
    await applyTransaction(final, session.id);
    await applyTransaction(final, session.id);
    const result = await db.order.findUniqueOrThrow({
      where: { id: order.id },
    });
    assert.equal(
      result.status,
      scenario === "approved"
        ? "PAID"
        : scenario === "declined"
          ? "CANCELLED"
          : "PAYMENT_REVIEW",
    );
    const stock = await db.variant.findUniqueOrThrow({
      where: { id: variant.id },
    });
    assert.equal(stock.stock, variant.stock);
    assert.equal(stock.reserved, variant.reserved);
    assert.equal(
      await db.inventoryMovement.count({ where: { orderId: order.id } }),
      0,
    );
    assert.equal(
      await db.mailOutbox.count({ where: { orderId: order.id } }),
      0,
    );
    console.log(
      `PASS: ${scenario}, authenticated result handling, replay and illustrative stock`,
    );
  }
} finally {
  const where = { order: { sessionId: session.id } };
  await db.warrantyCertificate.deleteMany({ where });
  await db.shippingEvent.deleteMany({ where });
  await db.payment.deleteMany({ where });
  await db.order.deleteMany({ where: { sessionId: session.id } });
  await db.visitorSession.delete({ where: { id: session.id } });
  await db.$disconnect();
}
