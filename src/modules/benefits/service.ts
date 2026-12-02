import { z } from "zod";
import { getDb } from "../../lib/db";
import type { Prisma } from "../../generated/prisma/client";
import { CommerceError, transaction } from "../commerce/service";
import { requireDevelopmentAccounts } from "../auth/service";
import { tokenHash } from "../auth/password";
import { adminTransaction } from "../admin/service";
import {
  rulesSchema,
  rewardSchema,
  redeemSchema,
  reasonSchema,
} from "./validation";
const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
const conflict = () =>
  new CommerceError(
    "EDIT_CONFLICT",
    "Los datos cambiaron. Recarga antes de continuar.",
  );
async function member(tx: Prisma.TransactionClient, token: string | undefined) {
  requireDevelopmentAccounts();
  if (!token || !/^[a-f0-9]{64}$/.test(token))
    throw new CommerceError("AUTH_REQUIRED", "Inicia sesión.", 401);
  const session = await tx.authSession.findUnique({
    where: { tokenHash: tokenHash(token) },
  });
  if (!session || session.expiresAt <= new Date())
    throw new CommerceError("AUTH_REQUIRED", "La sesión venció.", 401);
  const customer = await tx.customer.findFirst({
    where: { id: session.customerId, active: true, verifiedAt: { not: null } },
    select: { id: true },
  });
  if (!customer)
    throw new CommerceError(
      "VERIFICATION_REQUIRED",
      "Verifica tu correo para usar AURUM PRIVILEGE.",
      403,
    );
  return customer.id;
}
export async function privilege(token: string | undefined) {
  return transaction(async (tx) => {
    const id = await member(tx, token);
    const balance =
      (
        await tx.loyaltyEntry.aggregate({
          where: { customerId: id },
          _sum: { points: true },
        })
      )._sum.points ?? 0;
    return {
      balance,
      available: Math.max(0, balance),
      entries: await tx.loyaltyEntry.findMany({
        where: { customerId: id },
        select: { id: true, points: true, description: true, createdAt: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: 50,
      }),
      rewards: await tx.loyaltyReward.findMany({
        where: { active: true, stock: { gt: 0 } },
        orderBy: [{ points: "asc" }, { id: "asc" }],
        take: 100,
      }),
      redemptions: await tx.loyaltyRedemption.findMany({
        where: { customerId: id },
        select: {
          id: true,
          rewardName: true,
          points: true,
          state: true,
          note: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      rules: await tx.benefitSettings.findUniqueOrThrow({
        where: { id: "store" },
      }),
    };
  });
}
export async function redeem(token: string | undefined, input: unknown) {
  const data = redeemSchema.parse(input);
  return transaction(async (tx) => {
    const id = await member(tx, token);
    const existing = await tx.loyaltyRedemption.findUnique({
      where: {
        customerId_requestKey: { customerId: id, requestKey: data.requestKey },
      },
    });
    if (existing) {
      if (existing.rewardId !== data.rewardId)
        throw new CommerceError(
          "IDEMPOTENCY_CONFLICT",
          "Este intento ya corresponde a otra recompensa.",
        );
      return {
        id: existing.id,
        rewardName: existing.rewardName,
        points: existing.points,
        state: existing.state,
      };
    }
    const rules = await tx.benefitSettings.findUniqueOrThrow({
      where: { id: "store" },
    });
    if (!rules.loyaltyEnabled)
      throw new CommerceError(
        "LOYALTY_PAUSED",
        "El programa de prueba está pausado.",
      );
    const reward = await tx.loyaltyReward.findUnique({
      where: { id: data.rewardId },
    });
    if (!reward?.active || reward.stock < 1)
      throw new CommerceError(
        "REWARD_UNAVAILABLE",
        "La recompensa no está disponible.",
      );
    if (reward.version !== data.expectedVersion) throw conflict();
    const balance =
      (
        await tx.loyaltyEntry.aggregate({
          where: { customerId: id },
          _sum: { points: true },
        })
      )._sum.points ?? 0;
    if (balance < reward.points)
      throw new CommerceError(
        "POINTS_REQUIRED",
        "No tienes puntos suficientes.",
      );
    const changed = await tx.loyaltyReward.updateMany({
      where: {
        id: reward.id,
        version: reward.version,
        stock: { gt: 0 },
        active: true,
      },
      data: { stock: { decrement: 1 }, version: { increment: 1 } },
    });
    if (changed.count !== 1) throw conflict();
    const row = await tx.loyaltyRedemption.create({
      data: {
        customerId: id,
        requestKey: data.requestKey,
        rewardId: reward.id,
        rewardName: reward.name,
        points: reward.points,
      },
    });
    await tx.loyaltyEntry.create({
      data: {
        customerId: id,
        eventKey: "redeem:" + row.id,
        points: -row.points,
        description: "Canje de prueba: " + row.rewardName,
      },
    });
    return {
      id: row.id,
      rewardName: row.rewardName,
      points: row.points,
      state: row.state,
    };
  });
}
export async function benefitAdmin(token: string | undefined, input: unknown) {
  return adminTransaction(token, async (tx) => {
    const { query, page } = z
      .object({
        query: z.string().trim().max(100).default(""),
        page: z.coerce.number().int().min(1).max(10000).default(1),
      })
      .parse(input);
    const where = {
      OR: [
        {
          customer: {
            email: { contains: query, mode: "insensitive" as const },
          },
        },
        { rewardName: { contains: query, mode: "insensitive" as const } },
      ],
    };
    return {
      rules: await tx.benefitSettings.findUniqueOrThrow({
        where: { id: "store" },
      }),
      rewards: await tx.loyaltyReward.findMany({
        orderBy: { name: "asc" },
        take: 100,
      }),
      redemptions: await tx.loyaltyRedemption.findMany({
        where,
        include: { customer: { select: { name: true, email: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * 20,
        take: 20,
      }),
      total: await tx.loyaltyRedemption.count({ where }),
      page,
    };
  });
}
export async function saveBenefit(
  token: string | undefined,
  action: string,
  input: unknown,
) {
  return adminTransaction(token, async (tx, actorId) => {
    let before: unknown, after: unknown, entityId: string, reason: string;
    if (action === "RULES") {
      const data = rulesSchema.extend({ reason: reasonSchema }).parse(input);
      const { reason: r, version, ...values } = data;
      reason = r;
      entityId = "store";
      before = await tx.benefitSettings.findUniqueOrThrow({
        where: { id: entityId },
      });
      const changed = await tx.benefitSettings.updateMany({
        where: { id: entityId, version },
        data: { ...values, version: { increment: 1 } },
      });
      if (changed.count !== 1) throw conflict();
      after = await tx.benefitSettings.findUniqueOrThrow({
        where: { id: entityId },
      });
    } else if (action === "REWARD") {
      const {
        id,
        expectedVersion,
        reason: r,
        ...values
      } = rewardSchema.parse(input);
      reason = r;
      const old = id
        ? await tx.loyaltyReward.findUnique({ where: { id } })
        : null;
      if (
        (id && (!old || old.version !== expectedVersion)) ||
        (!id && expectedVersion !== undefined)
      )
        throw conflict();
      before = old ?? {};
      if (!old && (await tx.loyaltyReward.count()) >= 100)
        throw new CommerceError(
          "REWARD_LIMIT",
          "Máximo de 100 recompensas de prueba. Edita una existente.",
        );
      const row = old
        ? await tx.loyaltyReward.update({
            where: { id: old.id },
            data: { ...values, version: { increment: 1 } },
          })
        : await tx.loyaltyReward.create({ data: values });
      after = row;
      entityId = row.id;
    } else if (action === "REDEMPTION") {
      const d = z
        .object({
          id: z.string().min(1).max(100),
          expectedVersion: z.number().int().nonnegative(),
          state: z.enum(["FULFILLED", "CANCELLED"]),
          reason: reasonSchema,
        })
        .parse(input);
      reason = d.reason;
      entityId = d.id;
      const row = await tx.loyaltyRedemption.findUnique({
        where: { id: d.id },
      });
      if (!row)
        throw new CommerceError("NOT_FOUND", "Canje no encontrado.", 404);
      if (row.version !== d.expectedVersion || row.state !== "REQUESTED")
        throw conflict();
      if (d.state === "FULFILLED") {
        const balance =
          (
            await tx.loyaltyEntry.aggregate({
              where: { customerId: row.customerId },
              _sum: { points: true },
            })
          )._sum.points ?? 0;
        const customer = await tx.customer.findUniqueOrThrow({
          where: { id: row.customerId },
          select: { active: true },
        });
        if (balance < 0 || !customer.active)
          throw new CommerceError(
            "REDEMPTION_BLOCKED",
            "El cliente está suspendido o tiene saldo negativo. Revisa el canje antes de completarlo.",
          );
      }
      before = row;
      after = await tx.loyaltyRedemption.update({
        where: { id: row.id },
        data: { state: d.state, note: d.reason, version: { increment: 1 } },
      });
      if (d.state === "CANCELLED") {
        await tx.loyaltyEntry.create({
          data: {
            customerId: row.customerId,
            eventKey: "cancel:" + row.id,
            points: row.points,
            description:
              "Puntos devueltos por canje cancelado: " + row.rewardName,
          },
        });
        await tx.loyaltyReward.update({
          where: { id: row.rewardId },
          data: { stock: { increment: 1 }, version: { increment: 1 } },
        });
      }
    } else throw new CommerceError("ACTION", "Acción desconocida.", 400);
    await tx.adminAudit.create({
      data: {
        actorId,
        entityId,
        action: "BENEFITS_" + action,
        before: json(before),
        after: json(after),
        reason,
      },
    });
    return after;
  });
}
export async function certificateForSession(sessionId: string, id: string) {
  const row = await getDb().warrantyCertificate.findFirst({
    where: { id, order: { sessionId, demo: true } },
    include: {
      order: {
        select: {
          number: true,
          status: true,
          shippingStatus: true,
          payment: { select: { refund: { select: { status: true } } } },
        },
      },
    },
  });
  if (!row)
    throw new CommerceError(
      "NOT_FOUND",
      "Certificado no encontrado en tus pedidos.",
      404,
    );
  return row;
}

export async function certificateForAdmin(
  token: string | undefined,
  id: string,
) {
  return adminTransaction(token, async (tx) => {
    const row = await tx.warrantyCertificate.findFirst({
      where: { id, order: { demo: true } },
      include: {
        order: {
          select: {
            number: true,
            status: true,
            shippingStatus: true,
            payment: { select: { refund: { select: { status: true } } } },
          },
        },
      },
    });
    if (!row)
      throw new CommerceError("NOT_FOUND", "Certificado no encontrado.", 404);
    return row;
  });
}
