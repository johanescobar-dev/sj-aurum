import { authToken } from "@/lib/auth-http";
import { response, failure, assertOrigin, jsonBody, limit } from "@/lib/http";
import { privilege, redeem } from "@/modules/benefits/service";
import { requireCustomer } from "@/modules/auth/service";
export async function GET() {
  try {
    return response(await privilege(await authToken()));
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const token = await authToken(),
      c = await requireCustomer(token);
    await limit("redeem:" + c.id, 10);
    return response(await redeem(token, await jsonBody(request)));
  } catch (e) {
    return failure(e);
  }
}
