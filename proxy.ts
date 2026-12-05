import { NextRequest, NextResponse } from "next/server";
import { corsHeaders } from "@/lib/cors";

// CORS for the hosted API. Native shells (Tauri, legacy Electron) and local dev
// call these routes cross-origin; the allow-list lives in src/lib/allowed-origins.ts.
export function proxy(req: NextRequest) {
  const headers = corsHeaders(req.headers.get("origin") ?? "");

  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers });
  }

  const response = NextResponse.next();
  Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
