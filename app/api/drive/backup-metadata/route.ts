import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import { DriveServer } from "@/lib/drive/server";
import { hasPremiumFeatureServer } from "@/lib/premium/server";
import { PREMIUM_FEATURES } from "@/lib/premium";
export { OPTIONS } from "@/lib/cors";

export async function GET(req: Request) {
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
      return NextResponse.json({ error: "Drive not connected" }, { status: 400 });
    }

    // We need a fresh access token
    let token = integration.accessToken;
    if (integration.expiry < Date.now()) {
      const newTokens = await DriveServer.refreshAccessToken(integration.refreshToken);
      token = newTokens.accessToken;
      await DriveServer.updateIntegration(uid, {
        accessToken: newTokens.accessToken,
        expiry: newTokens.expiry,
      });
    }

    const file = await DriveServer.findBackupFile(token);

    if (!file) {
      return NextResponse.json({ exists: false });
    }

    return NextResponse.json({
      exists: true,
      id: file.id,
      modifiedTime: file.modifiedTime,
    });
  } catch (error: unknown) {
    if (error instanceof Error && (error.message === "Missing or invalid authorization header" || error.message === "Authentication failed")) {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_BACKUP_METADATA]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
