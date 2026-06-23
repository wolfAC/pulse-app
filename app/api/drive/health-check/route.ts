import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase/admin";
export { OPTIONS } from "@/lib/cors";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json({ ok: false, issue: "no-bearer-token" }, { status: 200 });
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return NextResponse.json({ ok: false, issue: "empty-token" }, { status: 200 });
  }

  try {
    const adminAuth = await getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(token);
    return NextResponse.json({ ok: true, uid: decoded.uid, email: decoded.email });
  } catch (e: unknown) {
    const code = (e as { code?: string }).code ?? "unknown";
    const detail = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, issue: "verify-failed", code, detail }, { status: 200 });
  }
}
