// Only explicitly selected public data belongs here. Never cache customer,
// session, order or administrator records. No cross-request pending promises:
// Workers disallow sharing another request's unfinished network operations.
const values = new Map<string, { until: number; value: unknown }>();
export async function publicSnapshot<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (process.env.APP_ENV !== "showcase") return load();
  const entry = values.get(key);
  if (entry && entry.until > Date.now()) return structuredClone(entry.value) as T;
  const value = await load();
  values.set(key, { until: Date.now() + 30000, value: structuredClone(value) });
  return value;
}
export function clearPublicSnapshots() { values.clear(); }
