import { z } from "zod";
import { authToken } from "@/lib/auth-http";
import { response, failure, assertOrigin, jsonBody, limit } from "@/lib/http";
import { requireAdmin } from "@/modules/auth/service";
import { benefitAdmin, saveBenefit } from "@/modules/benefits/service";
export async function GET(request: Request) {
  try {
    return response(
      await benefitAdmin(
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
      c = await requireAdmin(token);
    await limit("benefits:" + c.id, 40);
    const d = z
      .object({
        action: z.enum(["RULES", "REWARD", "REDEMPTION"]),
        data: z.unknown(),
      })
      .parse(await jsonBody(request));
    return response(await saveBenefit(token, d.action, d.data));
  } catch (e) {
    return failure(e);
  }
}
