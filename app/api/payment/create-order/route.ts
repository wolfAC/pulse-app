import { adminFirestoreUtils } from "@/lib/firebase/admin-utils";
import { NextResponse } from "next/server";
import { getAuthenticatedUser, unauthorizedResponse } from "@/lib/auth-server";
import Razorpay from "razorpay";

// Simple in-memory cache for pricing plans
const pricingCache = new Map<
  string,
  { data: Record<string, unknown>; expiry: number }
>();
const CACHE_TTL = 3600 * 1000; // 1 hour

export async function POST(req: Request) {
  try {
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const userId = await getAuthenticatedUser(req).catch(() => {
      throw new Error("unauthorized");
    });

    const body = await req.json();
    const { planId } = body;

    if (!planId) {
      return NextResponse.json({ error: "Missing planId" }, { status: 400 });
    }

    // Check cache first
    let planData;
    const cached = pricingCache.get(planId);
    if (cached && Date.now() < cached.expiry) {
      planData = cached.data;
    } else {
      // Fetch from Firestore using Admin SDK
      planData = await adminFirestoreUtils.getPricingPlan(planId);
      if (planData) {
        pricingCache.set(planId, {
          data: planData,
          expiry: Date.now() + CACHE_TTL,
        });
      }
    }

    if (!planData) {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }

    const price = (
      planData.offerEnabled ? planData.offerPrice : planData.actualPrice
    ) as number;
    const amount = Math.round(price * 100); // Razorpay expects an integer in paise

    // Razorpay rejects orders below 100 paise (₹1); fail fast with a clear error.
    if (!Number.isFinite(amount) || amount < 100) {
      return NextResponse.json(
        { error: "Plan amount is below the minimum of 100 paise" },
        { status: 400 },
      );
    }

    const options = {
      amount,
      currency: (planData.currency as string) || "INR",
      // Razorpay caps receipt at 40 chars; Firebase UIDs are ~28 chars
      receipt: `r_${Date.now()}_${userId}`.slice(0, 40),
      // Bind the plan and buyer to the order so verification can trust them
      // instead of the client request body.
      notes: { planId, userId },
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
    console.error("Razorpay order creation error:", error);
    return NextResponse.json(
      { error: "Internal server error during order creation" },
      { status: 500 },
    );
  }
}
