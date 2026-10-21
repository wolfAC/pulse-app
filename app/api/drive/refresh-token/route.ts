import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import { DriveServer } from "@/lib/drive/server";
import { hasPremiumFeatureServer } from "@/lib/premium/server";
import { PREMIUM_FEATURES } from "@/lib/premium";
export { OPTIONS } from "@/lib/cors";

export async function POST(req: Request) {
  try {
    const uid = await getAuthenticatedUser(req);

    // Premium check
    const hasDriveSync = await hasPremiumFeatureServer(uid, PREMIUM_FEATURES.DRIVE_SYNC);
    if (!hasDriveSync) {
      return NextResponse.json(
        { error: "Premium subscription required for Drive Sync" },
        { status: 402 }
      );
    }

    const integration = await DriveServer.getIntegration(uid);
    if (!integration || !integration.connected) {
      return NextResponse.json(
        { error: "Google Drive not connected" },
        { status: 400 }
      );
    }

    const tokens = await DriveServer.refreshAccessToken(integration.refreshToken);
    await DriveServer.updateIntegration(uid, {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken || integration.refreshToken,
      expiry: tokens.expiry,
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage === "Missing or invalid authorization header" || errorMessage === "Authentication failed") {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_REFRESH_TOKEN]", error);
    return NextResponse.json(
      { error: errorMessage || "Internal server error" },
      { status: 500 }
    );
  }
}
