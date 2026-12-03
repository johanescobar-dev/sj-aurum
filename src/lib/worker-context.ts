import { AsyncLocalStorage } from "node:async_hooks";
import type { PrismaClient } from "../generated/prisma/client";

export interface ImageBinding {
  info(stream: ReadableStream): Promise<{ format: string; width?: number; height?: number }>;
  input(stream: ReadableStream): {
    transform(options: { width: number; height: number; fit: "scale-down" }): {
      output(options: { format: "image/webp"; quality: number; anim: false }): Promise<{ response(): Response }>;
    };
  };
}
export type WorkerScope = { databaseUrl: string; images?: ImageBinding; db?: PrismaClient; background?: Promise<unknown>[] };
export const workerContext = new AsyncLocalStorage<WorkerScope>();
