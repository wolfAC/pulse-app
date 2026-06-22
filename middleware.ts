import { NextRequest, NextResponse } from "next/server";

const ELECTRON_ORIGIN = "pulse://local";

const ALLOWED_ORIGINS = new Set([
  ELECTRON_ORIGIN,
  "http://localhost:3000",
  "http://localhost:3001",
]);

const CORS_HEADERS = {
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
};

export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin") ?? "";
  const isAllowed = ALLOWED_ORIGINS.has(origin);

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 204,
      headers: {
        ...(isAllowed ? { "Access-Control-Allow-Origin": origin } : {}),
        ...CORS_HEADERS,
      },
    });
  }

  const response = NextResponse.next();

  if (isAllowed) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => response.headers.set(k, v));
  }

  return response;
}

export const config = {
  matcher: "/api/drive/:path*",
};
