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
      return NextResponse.json({ error: "Drive not connected" }, { status: 400 });
    }

    const { content } = await req.json();
    if (!content) {
      return NextResponse.json({ error: "Backup content is required" }, { status: 400 });
    }

    let token = integration.accessToken;
    if (integration.expiry < Date.now()) {
      const newTokens = await DriveServer.refreshAccessToken(integration.refreshToken);
      token = newTokens.accessToken;
      await DriveServer.updateIntegration(uid, {
        accessToken: newTokens.accessToken,
        expiry: newTokens.expiry,
      });
    }

    await DriveServer.uploadBackup(token, content);

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    if (message === "Missing or invalid authorization header" || message === "Authentication failed") {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_UPLOAD_BACKUP]", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
