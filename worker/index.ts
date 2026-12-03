import handler from "vinext/server/fetch-handler";
import snapshot from "../src/modules/catalog/showcase-public.json";
import { seedPublicSnapshots } from "../src/lib/public-cache";
import { workerContext, type WorkerScope, type ImageBinding } from "../src/lib/worker-context";

seedPublicSnapshots(snapshot);
export default {
  async fetch(request: Request, env: { DATABASE_URL?: string; IMAGES?: ImageBinding }, ctx: { waitUntil(promise: Promise<unknown>): void }) {
    const scope: WorkerScope = { databaseUrl: env.DATABASE_URL ?? "", images: env.IMAGES, background: [] };
    return workerContext.run(scope, async () => {
      let closed = false;
      const close = async () => {
        if (closed) return;
        closed = true;
        await Promise.allSettled(scope.background ?? []);
        await scope.db?.$disconnect();
      };
      try {
        const response: Response = await handler.fetch(request);
        if (!response.body) { await close(); return response; }
        const reader = response.body.getReader();
        // Streaming server components may continue reading the database after
        // fetch returns. Release connections only when that stream completes.
        const stream = new ReadableStream({
          async pull(controller) {
            try {
              const { value, done } = await reader.read();
              if (done) { controller.close(); ctx.waitUntil(close()); }
              else controller.enqueue(value);
            } catch (error) { controller.error(error); ctx.waitUntil(close()); }
          },
          async cancel(reason) {
            try { await reader.cancel(reason); } finally { ctx.waitUntil(close()); }
          },
        });
        return new Response(stream, response);
      } catch (error) { await close(); throw error; }
    });
  },
};
