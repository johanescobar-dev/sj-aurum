import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";

export function proxy(request: NextRequest) {
  const nonce = randomBytes(24).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  // Inline styles support React's style properties; scripts require a fresh nonce.
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "frame-src https://checkout.wompi.co",
    "form-action 'self' https://checkout.wompi.co",
    `connect-src 'self'${dev ? " ws://127.0.0.1:* ws://localhost:*" : ""}`,
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images/|brand/|uploads/|media/).*)",
  ],
};
