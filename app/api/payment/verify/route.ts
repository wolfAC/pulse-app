import crypto from "crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import { grantPlanToUser } from "@/lib/premium/server";
import Razorpay from "razorpay";

export async function POST(req: Request) {
  try {
    const userId = await getAuthenticatedUser(req).catch(() => {
      throw new Error("unauthorized");
    });

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        { error: "Missing payment details" },
        { status: 400 },
      );
    }

    // Verify signature using HMAC SHA256 with a timing-safe comparison.
    const secret = process.env.RAZORPAY_KEY_SECRET!;
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    const sigBuf = Buffer.from(razorpay_signature, "utf8");
    const expectedBuf = Buffer.from(expectedSignature, "utf8");
    const signatureValid =
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf);

    if (!signatureValid) {
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400 },
      );
    }

    // The signature only proves the payment belongs to this order — it says
    // nothing about which plan was bought. Fetch the order and read the plan
    // from the notes we attached at creation, so the client cannot upgrade
    // itself by sending an arbitrary plan id.
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
    const order = await razorpay.orders.fetch(razorpay_order_id);
    const plan = order.notes?.planId as string | undefined;
    const orderUserId = order.notes?.userId as string | undefined;

    // The order must belong to the authenticated user and name a known plan.
    if (!plan || orderUserId !== userId) {
      return NextResponse.json(
        { error: "Order does not match authenticated user" },
        { status: 400 },
      );
    }

    const result = await grantPlanToUser(userId, plan, razorpay_payment_id);
    if (!result.ok) {
      const status = result.reason === "plan_not_found" ? 404 : 400;
      return NextResponse.json({ error: result.reason }, { status });
    }

    return NextResponse.json({
      success: true,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "unauthorized") {
      return unauthorizedResponse();
    }
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { error: "Internal server error during verification" },
      { status: 500 },
    );
  }
}
