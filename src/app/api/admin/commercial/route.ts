import { authToken } from "@/lib/auth-http";
import { response, failure, assertOrigin, jsonBody, limit } from "@/lib/http";
import { requireAdmin } from "@/modules/auth/service";
import {
  listCommercial,
  saveCommercial,
} from "@/modules/admin/commercial-service";
import { z } from "zod";
export async function GET(request: Request) {
  try {
    return response(
      await listCommercial(
        await authToken(),
        Object.fromEntries(new URL(request.url).searchParams),
      ),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const token = await authToken(),
      actor = await requireAdmin(token);
    await limit("commercial:" + actor.id, 40);
    const { kind, data } = z
      .object({
        kind: z.enum(["customers", "coupons", "promotions", "settings"]),
        data: z.unknown(),
      })
      .parse(await jsonBody(request));
    return response(await saveCommercial(token, kind, data));
  } catch (e) {
    return failure(e);
  }
}
