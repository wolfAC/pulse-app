import { NextResponse } from "next/server";
import crypto from "crypto";
import { firestoreUtils } from "@/lib/firebase/firestore";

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
      !userId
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
    let expiresAt: string | undefined;
    if (plan === "monthly") {
      const date = new Date();
      date.setMonth(date.getMonth() + 1);
      expiresAt = date.toISOString();
    } else if (plan === "yearly") {
      const date = new Date();
      date.setFullYear(date.getFullYear() + 1);
      expiresAt = date.toISOString();
    } else if (plan === "lifetime") {
      expiresAt = "9999-12-31T23:59:59Z";
    }

    // Update user profile in Firestore
    await firestoreUtils.updateProfile(userId, {
      premium: true,
      premiumPlan: plan,
      premiumExpiresAt: expiresAt,
    });

    return NextResponse.json({
      success: true,
      message: "Payment verified and premium activated",
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "Internal server error during verification" },
      { status: 500 },
    );
  }
}
