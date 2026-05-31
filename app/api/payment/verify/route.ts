import { adminFirestoreUtils } from "@/lib/firebase/admin-utils";
import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";

export async function POST(req: Request) {
  try {
    const userId = await getAuthenticatedUser(req).catch(() => {
      throw new Error("unauthorized");
    });

    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      plan,
    } = body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !plan
    ) {
      return NextResponse.json(
        { error: "Missing payment details" },
        { status: 400 },
      );
    }

    // Verify signature manually using HMAC SHA256
    const secret = process.env.RAZORPAY_KEY_SECRET!;
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    if (razorpay_signature !== expectedSignature) {
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400 },
      );
    }

    // Calculate expiration date based on plan
    let expiresAt: number | null = null;
    const now = Date.now();

    if (plan.includes("monthly")) {
      expiresAt = now + 30 * 24 * 60 * 60 * 1000;
    } else if (plan.includes("yearly")) {
      expiresAt = now + 365 * 24 * 60 * 60 * 1000;
    } else if (plan.includes("lifetime")) {
      expiresAt = null; // Lifetime doesn't expire
    }

    // Update user profile in Firestore using Admin SDK
    await adminFirestoreUtils.updateUserProfile(userId, {
      planId: plan,
      purchasedAt: now,
      planExpiresAt: expiresAt,
      paymentId: razorpay_payment_id,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "unauthorized") {
      return unauthorizedResponse();
    }
    // eslint-disable-next-line no-console
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "Internal server error during verification" },
      { status: 500 },
    );
  }
}
