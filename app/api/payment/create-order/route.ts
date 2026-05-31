import { adminFirestoreUtils } from "@/lib/firebase/admin-utils";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import Razorpay from "razorpay";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: Request) {
  try {
    const userId = await getAuthenticatedUser(req).catch(() => {
      throw new Error("unauthorized");
    });

    const body = await req.json();
    const { planId } = body;

    if (!planId) {
      return NextResponse.json(
        { error: "Missing planId" },
        { status: 400 },
      );
    }

    // Fetch plan details from Firestore using Admin SDK
    const planData = await adminFirestoreUtils.getPricingPlan(planId);
    if (!planData) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    const amount =
      (planData.offerEnabled ? planData.offerPrice : planData.actualPrice) *
      100; // Razorpay expects paise

    const options = {
      amount,
      currency: planData.currency || "INR",
      receipt: `receipt_${Date.now()}_${userId}`,
    };

    const order = await razorpay.orders.create(options);

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "unauthorized") {
      return unauthorizedResponse();
    }
    // eslint-disable-next-line no-console
    console.error("Razorpay order creation error:", error);
    return NextResponse.json(
      { error: "Internal server error during order creation" },
      { status: 500 },
    );
  }
}
