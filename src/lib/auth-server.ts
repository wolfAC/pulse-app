import { getAdminAuth } from "./firebase/admin";
import { NextResponse } from "next/server";

/**
 * Extracts the Bearer token from the Authorization header and verifies it using Firebase Admin SDK.
 * Returns the verified uid if successful, or throws an error if authentication fails.
 */
export async function getAuthenticatedUser(req: Request): Promise<string> {
  const authHeader = req.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("Missing or invalid authorization header");
  }

  const token = authHeader.split(" ")[1];
  const adminAuth = await getAdminAuth();

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    if (!decodedToken || !decodedToken.uid) {
      throw new Error("Invalid token: no uid found");
    }
    return decodedToken.uid;
  } catch (error) {
    console.error("Token verification failed:", error);
    throw new Error("Authentication failed", { cause: error });
  }
}

/**
 * Helper to return a 401 response for authentication failures.
 */
export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Unauthorized: Authentication is required" },
    { status: 401 }
  );
}
