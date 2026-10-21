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

    const url = await DriveServer.getAuthUrl();
    return NextResponse.json({ url });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (errorMessage === "Missing or invalid authorization header" || errorMessage === "Authentication failed") {
      return unauthorizedResponse();
    }
    console.error("[DRIVE_AUTH_URL]", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
