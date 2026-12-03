import { workerContext } from "./worker-context";
// Only explicitly selected public data belongs here. Never cache customer,
// session, order or administrator records. No cross-request pending promises:
// Workers disallow sharing another request's unfinished network operations.
const values = new Map<string, { until: number; value: unknown }>();
let generation = 0;
export function seedPublicSnapshots(seed: Record<string, unknown>) {
  for (const key of ["catalog", "store-header", "collections"]) {
    if (Object.hasOwn(seed, key) && !values.has(key)) values.set(key, { until: 0, value: structuredClone(seed[key]) });
  }
}
export async function publicSnapshot<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (process.env.APP_ENV !== "showcase") return load();
  const entry = values.get(key);
  if (entry && entry.until > Date.now()) return structuredClone(entry.value) as T;
  const background = workerContext.getStore()?.background;
  const currentGeneration = generation;
  if (entry && background) {
    // Never share another request's unfinished I/O. Keep this request's client
    // alive until its refresh finishes; the public page can stream immediately.
    const refresh = load().then(value => {
      if (generation === currentGeneration) values.set(key, { until: Date.now() + 30000, value: structuredClone(value) });
    }).catch(() => { console.warn("Public snapshot refresh unavailable"); });
    background.push(refresh);
    return structuredClone(entry.value) as T;
  }
  const value = await load();
  values.set(key, { until: Date.now() + 30000, value: structuredClone(value) });
  return value;
}
export function clearPublicSnapshots() { generation++; values.clear(); }
