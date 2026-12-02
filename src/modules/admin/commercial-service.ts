import { adminTransaction } from "./service";
import { CommerceError } from "../commerce/service";
import {
  commercialListSchema,
  couponAdminSchema,
  promotionAdminSchema,
  customerAdminSchema,
  settingsAdminSchema,
} from "./commercial-validation";
import type { Prisma } from "../../generated/prisma/client";
const customerSelect = {
  id: true,
  name: true,
  email: true,
  active: true,
  verifiedAt: true,
  createdAt: true,
  role: true,
  adminVersion: true,
  adminNote: true,
} as const;
const conflict = () =>
  new CommerceError(
    "EDIT_CONFLICT",
    "Los datos cambiaron. Recarga antes de guardar.",
  );
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
export async function listCommercial(
  token: string | undefined,
  input: unknown,
) {
  return adminTransaction(token, async (tx) => {
    const { kind, query, page, id } = commercialListSchema.parse(input);
    const paging = { skip: (page - 1) * 20, take: 20 };
    if (kind === "settings")
      return {
        settings: await tx.commercialSettings.findUniqueOrThrow({
          where: { id: "store" },
        }),
      };
    if (kind === "customers") {
      if (id) {
        const c = await tx.customer.findUnique({
          where: { id },
          select: { ...customerSelect, cartSessionId: true },
        });
        if (!c)
          throw new CommerceError("NOT_FOUND", "Cliente no encontrado.", 404);
        const { cartSessionId, ...customer } = c;
        const orders = await tx.order.findMany({
          where: { sessionId: cartSessionId, demo: true },
          select: {
            id: true,
            number: true,
            status: true,
            total: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        });
        const orderCount = await tx.order.count({
          where: { sessionId: cartSessionId, demo: true },
        });
        const balance =
          (
            await tx.loyaltyEntry.aggregate({
              where: { customerId: id },
              _sum: { points: true },
            })
          )._sum.points ?? 0;
        const certificates = await tx.warrantyCertificate.findMany({
          where: { order: { sessionId: cartSessionId } },
          select: { id: true, number: true, state: true },
          orderBy: { issuedAt: "desc" },
          take: 20,
        });
        return { customer, orders, orderCount, balance, certificates };
      }
      const where = {
        OR: [
          { name: { contains: query, mode: "insensitive" as const } },
          { email: { contains: query, mode: "insensitive" as const } },
        ],
      };
      return {
        rows: await tx.customer.findMany({
          where,
          select: customerSelect,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          ...paging,
        }),
        total: await tx.customer.count({ where }),
        page,
      };
    }
    if (kind === "coupons") {
      const where = {
        demo: true,
        code: { contains: query, mode: "insensitive" as const },
      };
      return {
        rows: await tx.coupon.findMany({
          where,
          orderBy: { code: "asc" },
          ...paging,
        }),
        total: await tx.coupon.count({ where }),
        page,
      };
    }
    const where = { name: { contains: query, mode: "insensitive" as const } };
    return {
      rows: await tx.promotion.findMany({
        where,
        orderBy: [{ name: "asc" }, { id: "asc" }],
        ...paging,
      }),
      total: await tx.promotion.count({ where }),
      page,
    };
  });
}
export async function saveCommercial(
  token: string | undefined,
  kind: string,
  input: unknown,
) {
  return adminTransaction(token, async (tx, actorId) => {
    let before: unknown, after: unknown, entityId: string, reason: string;
    if (kind === "customers") {
      const d = customerAdminSchema.parse(input);
      reason = d.reason;
      entityId = d.id;
      const c = await tx.customer.findUnique({
        where: { id: d.id },
        select: customerSelect,
      });
      if (!c)
        throw new CommerceError("NOT_FOUND", "Cliente no encontrado.", 404);
      if (c.role === "ADMIN")
        throw new CommerceError(
          "ADMIN_PROTECTED",
          "Las cuentas administradoras no se modifican desde clientes.",
          403,
        );
      if (c.adminVersion !== d.expectedVersion) throw conflict();
      before = c;
      const changed = await tx.customer.updateMany({
        where: { id: d.id, adminVersion: d.expectedVersion, role: "CUSTOMER" },
        data: {
          active: d.active,
          adminNote: d.adminNote,
          adminVersion: { increment: 1 },
        },
      });
      if (changed.count !== 1) throw conflict();
      if (!d.active) {
        await tx.authSession.deleteMany({ where: { customerId: d.id } });
        await tx.accountToken.updateMany({
          where: { customerId: d.id, usedAt: null },
          data: { usedAt: new Date() },
        });
      }
      after = await tx.customer.findUniqueOrThrow({
        where: { id: d.id },
        select: customerSelect,
      });
    } else if (kind === "coupons") {
      const d = couponAdminSchema.parse(input);
      reason = d.reason;
      entityId = d.code;
      const c = await tx.coupon.findUnique({ where: { code: d.code } });
      before = c ?? {};
      if (
        (c && (!c.demo || c.version !== d.expectedVersion)) ||
        (!c && d.expectedVersion !== undefined)
      )
        throw conflict();
      if (c && d.usageLimit < c.used)
        throw new CommerceError(
          "COUPON_USAGE",
          "El límite no puede ser menor que los usos ya registrados.",
        );
      const values = {
        percent: d.percent,
        minimum: d.minimum,
        usageLimit: d.usageLimit,
        active: d.active,
        startsAt: new Date(d.startsAt),
        expiresAt: new Date(d.expiresAt),
      };
      after = c
        ? await tx.coupon.update({
            where: { code: d.code },
            data: { ...values, version: { increment: 1 } },
          })
        : await tx.coupon.create({
            data: { code: d.code, ...values, demo: true },
          });
    } else if (kind === "promotions") {
      const d = promotionAdminSchema.parse(input);
      reason = d.reason;
      const c = d.id
        ? await tx.promotion.findUnique({ where: { id: d.id } })
        : null;
      before = c ?? {};
      if (
        (d.id && (!c || c.version !== d.expectedVersion)) ||
        (!d.id && d.expectedVersion !== undefined)
      )
        throw conflict();
      const values = {
        name: d.name,
        percent: d.percent,
        minimum: d.minimum,
        active: d.active,
        startsAt: new Date(d.startsAt),
        expiresAt: new Date(d.expiresAt),
      };
      const result = c
        ? await tx.promotion.update({
            where: { id: c.id },
            data: { ...values, version: { increment: 1 } },
          })
        : await tx.promotion.create({ data: values });
      after = result;
      entityId = result.id;
    } else if (kind === "settings") {
      const {
        expectedVersion,
        reason: r,
        ...values
      } = settingsAdminSchema.parse(input);
      reason = r;
      entityId = "store";
      before = await tx.commercialSettings.findUniqueOrThrow({
        where: { id: entityId },
      });
      const changed = await tx.commercialSettings.updateMany({
        where: { id: entityId, version: expectedVersion },
        data: { ...values, version: { increment: 1 } },
      });
      if (changed.count !== 1) throw conflict();
      after = await tx.commercialSettings.findUniqueOrThrow({
        where: { id: entityId },
      });
    } else throw new CommerceError("NOT_FOUND", "Sección no encontrada.", 404);
    await tx.adminAudit.create({
      data: {
        actorId,
        entityId,
        action: "COMMERCIAL_" + kind.toUpperCase(),
        before: json(before),
        after: json(after),
        reason,
      },
    });
    return after;
  });
}
