import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import { DriveServer } from "@/lib/drive/server";
import { hasPremiumFeatureServer } from "@/lib/premium/server";
import { PREMIUM_FEATURES } from "@/lib/premium";
export { OPTIONS } from "@/lib/cors";

// Used by the Electron OAuth flow: the desktop client exchanges the code
// client-side, then POSTs the resulting tokens here for server-side storage.
export async function POST(req: Request) {
  try {
    const uid = await getAuthenticatedUser(req);
    const { accessToken, refreshToken, expiry } = await req.json();

    if (!accessToken || !refreshToken || !expiry) {
      return NextResponse.json(
        { error: "accessToken, refreshToken, and expiry are required" },
        { status: 400 }
      );
    }

    const hasDriveSync = await hasPremiumFeatureServer(uid, PREMIUM_FEATURES.DRIVE_SYNC);
    if (!hasDriveSync) {
      return NextResponse.json(
        { error: "Premium subscription required for Drive Sync" },
        { status: 402 }
      );
    }

    await DriveServer.storeIntegration(uid, { accessToken, refreshToken, expiry });
    return NextResponse.json({ connected: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (
      errorMessage === "Missing or invalid authorization header" ||
      errorMessage === "Authentication failed"
    ) {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_STORE_INTEGRATION]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
