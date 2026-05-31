import { firestoreUtils } from "@/lib/firebase/firestore";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { planId, userId } = body;

    if (!planId || !userId) {
      return NextResponse.json(
        { error: "Missing planId or userId" },
        { status: 400 },
      );
    }

    // Fetch plan details from Firestore to get the amount
    const planData = await firestoreUtils.getPricingPlan(planId);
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
    // eslint-disable-next-line no-console
    console.error("Razorpay order creation error:", error);
    return NextResponse.json(
      { error: "Internal server error during order creation" },
      { status: 500 },
    );
  }
}
