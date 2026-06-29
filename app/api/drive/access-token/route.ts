import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import { DriveServer, DriveConfigurationError, DriveSessionError } from "@/lib/drive/server";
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
      return NextResponse.json(
        { error: "Google Drive not connected" },
        { status: 400 }
      );
    }

    // If token is expired (or expires within 60s), refresh it
    if (Date.now() >= integration.expiry - 60000) {
      try {
        const tokens = await DriveServer.refreshAccessToken(integration.refreshToken);
        await DriveServer.updateIntegration(uid, {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken || integration.refreshToken,
          expiry: tokens.expiry,
        });
        return NextResponse.json({
          accessToken: tokens.accessToken,
          expiry: tokens.expiry,
        });
      } catch (refreshError: unknown) {
        console.error("[DRIVE_ACCESS_TOKEN_REFRESH]", refreshError);

        if (refreshError instanceof DriveSessionError) {
          return NextResponse.json(
            { error: "Google Drive session expired. Please reconnect your account." },
            { status: 401 }
          );
        }

        if (refreshError instanceof DriveConfigurationError) {
          return NextResponse.json(
            { error: "Server configuration error. Please contact support." },
            { status: 500 }
          );
        }

        return NextResponse.json(
          { error: "An unexpected error occurred during Drive token refresh." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      accessToken: integration.accessToken,
      expiry: integration.expiry,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage === "Missing or invalid authorization header" || errorMessage === "Authentication failed") {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_ACCESS_TOKEN]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
