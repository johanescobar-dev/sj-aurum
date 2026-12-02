import { z } from "zod";
const version = z.number().int().nonnegative();
const reason = z.string().trim().min(8).max(500);
const period = {
  percent: z.number().int().min(1).max(90),
  minimum: z.number().int().min(0).max(100000000),
  active: z.boolean(),
  startsAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  reason,
};
export const couponAdminSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,30}$/),
    expectedVersion: version.optional(),
    usageLimit: z.number().int().min(1).max(1000000),
    ...period,
  })
  .refine(
    (v) => Date.parse(v.expiresAt) > Date.parse(v.startsAt),
    "La fecha final debe ser posterior al inicio",
  );
export const promotionAdminSchema = z
  .object({
    id: z.string().min(1).max(100).optional(),
    expectedVersion: version.optional(),
    name: z.string().trim().min(3).max(100),
    ...period,
  })
  .refine(
    (v) => Date.parse(v.expiresAt) > Date.parse(v.startsAt),
    "La fecha final debe ser posterior al inicio",
  );
export const customerAdminSchema = z.object({
  id: z.string().min(1).max(100),
  expectedVersion: version,
  active: z.boolean(),
  adminNote: z.string().trim().max(1000),
  reason,
});
export const settingsAdminSchema = z.object({
  expectedVersion: version,
  storeName: z.string().trim().min(2).max(80),
  contactEmail: z.union([z.email().max(100), z.literal("")]),
  contactPhone: z
    .string()
    .trim()
    .regex(/^[+0-9 ()-]{0,25}$/),
  announcement: z.string().trim().max(200),
  minimumOrder: z.number().int().min(0).max(100000000),
  reason,
});
export const commercialListSchema = z.object({
  kind: z.enum(["customers", "coupons", "promotions", "settings"]),
  query: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  id: z.string().max(100).optional(),
});
