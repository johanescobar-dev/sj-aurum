import { z } from "zod";
export const rulesSchema = z.object({
  version: z.number().int().nonnegative(),
  warrantyTitle: z.string().trim().min(3).max(120),
  warrantyTerms: z.string().trim().min(20).max(5000),
  warrantyDays: z.number().int().min(1).max(3650).nullable(),
  loyaltyEnabled: z.boolean(),
  pesosPerPoint: z.number().int().min(100).max(10000000),
});
export const reasonSchema = z.string().trim().min(8).max(500);
export const rewardSchema = z.object({
  id: z.string().max(100).optional(),
  expectedVersion: z.number().int().nonnegative().optional(),
  name: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(500),
  points: z.number().int().min(1).max(1000000),
  stock: z.number().int().min(0).max(1000000),
  active: z.boolean(),
  reason: reasonSchema,
});
export const redeemSchema = z.object({
  rewardId: z.string().min(1).max(100),
  expectedVersion: z.number().int().nonnegative(),
  requestKey: z.uuid(),
  acceptedDemo: z.literal(true),
});
