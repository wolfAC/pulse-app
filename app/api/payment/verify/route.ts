import { firestoreUtils } from "@/lib/firebase/firestore";
import crypto from "crypto";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      userId,
      plan,
    } = body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !userId ||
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

    // Calculate expiration date based on plan (matches the logic in original)
    let expiresAt: number | null = null;
    const now = Date.now();

    if (plan.includes("monthly")) {
      expiresAt = now + 30 * 24 * 60 * 60 * 1000;
    } else if (plan.includes("yearly")) {
      expiresAt = now + 365 * 24 * 60 * 60 * 1000;
    } else if (plan.includes("lifetime")) {
      expiresAt = null; // Lifetime doesn't expire
    }

    // Update user profile in Firestore as per spec
    await firestoreUtils.updateProfile(userId, {
      planId: plan,
      purchasedAt: now,
      planExpiresAt: expiresAt,
      paymentId: razorpay_payment_id,
    });

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "Internal server error during verification" },
      { status: 500 },
    );
  }
}
