import { NextResponse } from "next/server";

const ALLOWED_ORIGINS = new Set([
  "pulse://local",
  "http://localhost:3000",
  "http://localhost:3001",
]);

export function corsHeaders(origin: string): Record<string, string> {
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}

export function OPTIONS(req: Request): NextResponse {
  const origin = req.headers.get("origin") ?? "";
  return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}
