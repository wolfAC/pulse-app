import { NextResponse } from "next/server";
import {
  ALLOWED_ORIGINS,
  CORS_ALLOW_HEADERS,
  CORS_MAX_AGE,
  CORS_METHODS,
} from "@/lib/allowed-origins";

export function corsHeaders(origin: string): Record<string, string> {
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": CORS_METHODS,
    "Access-Control-Allow-Headers": CORS_ALLOW_HEADERS,
    "Access-Control-Max-Age": CORS_MAX_AGE,
    Vary: "Origin",
  };
}

export function OPTIONS(req: Request): NextResponse {
  const origin = req.headers.get("origin") ?? "";
  return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}
