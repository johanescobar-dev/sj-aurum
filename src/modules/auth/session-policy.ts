// Absolute server-side lifetime; existing sessions are checked too.
export const ADMIN_SESSION_MS = 60 * 60 * 1000;
export function adminSessionIsFresh(createdAt: Date, now = Date.now()) {
  return (
    createdAt.getTime() <= now && now - createdAt.getTime() < ADMIN_SESSION_MS
  );
}
