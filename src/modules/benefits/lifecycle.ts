import { randomUUID } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { rulesSchema } from "./validation";
export async function syncOrderBenefits(
  tx: Prisma.TransactionClient,
  orderId: string,
) {
  const o = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      items: true,
      payment: { include: { refund: true } },
      session: { select: { customer: { select: { id: true } } } },
    },
  });
  if (!o.demo) return;
  const reversed = o.status === "REFUNDED" || o.shippingStatus === "RETURNED";
  if (reversed) {
    await tx.warrantyCertificate.updateMany({
      where: { orderId, state: "ISSUED" },
      data: { state: "REVOKED" },
    });
    const earned = await tx.loyaltyEntry.findUnique({
      where: { eventKey: "earn:" + orderId },
    });
    if (earned)
      await tx.loyaltyEntry.upsert({
        where: { eventKey: "reverse:" + orderId },
        create: {
          eventKey: "reverse:" + orderId,
          customerId: earned.customerId,
          orderId,
          points: -earned.points,
          description:
            "Anulación de puntos por devolución o reembolso de prueba",
        },
        update: {},
      });
    return;
  }
  if (
    o.status !== "PAID" ||
    o.shippingStatus !== "DELIVERED" ||
    o.payment?.status !== "APPROVED" ||
    o.payment.refund
  )
    return;
  // Los pedidos anteriores al módulo no reciben condiciones ni puntos retroactivos.
  if (!o.benefitsSnapshot) return;
  const rules = rulesSchema.parse(o.benefitsSnapshot);
  await tx.warrantyCertificate.upsert({
    where: { orderId },
    create: {
      orderId,
      number: "DEMO-" + randomUUID().toUpperCase(),
      title: rules.warrantyTitle,
      terms: rules.warrantyTerms,
      products: o.items.map((i) => ({
        name: i.productName,
        variant: i.variantLabel,
        quantity: i.quantity,
        sku: i.sku,
      })),
      purchasedAt: o.createdAt,
      expiresAt: rules.warrantyDays
        ? new Date(Date.now() + rules.warrantyDays * 86400000)
        : null,
    },
    update: {},
  });
  const customerId = o.session.customer?.id;
  const points = Math.floor((o.subtotal - o.discount) / rules.pesosPerPoint);
  if (customerId && rules.loyaltyEnabled && points > 0)
    await tx.loyaltyEntry.upsert({
      where: { eventKey: "earn:" + orderId },
      create: {
        eventKey: "earn:" + orderId,
        customerId,
        orderId,
        points,
        description: "Puntos de prueba por pedido " + o.number,
      },
      update: {},
    });
}
