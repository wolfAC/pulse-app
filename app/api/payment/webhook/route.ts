import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { grantPlanToUser } from "@/lib/premium/server";

/**
 * Razorpay webhook receiver.
 *
 * This is the reliable source of truth for granting premium: the browser
 * checkout handler can be interrupted (tab closed, network drop) after the
 * payment is captured, but the webhook always fires. Both paths call the same
 * idempotent grant helper, so a payment processed by both is granted once.
 *
 * Configure in Dashboard → Settings → Webhooks with the `payment.captured` and
 * `order.paid` events, pointing at /api/payment/webhook, and set
 * RAZORPAY_WEBHOOK_SECRET to the signing secret shown there.
 */
export async function POST(req: Request) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
  }

  // Signature is computed over the exact raw body, so read text (not json).
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  let isValid: boolean;
  try {
    isValid = Razorpay.validateWebhookSignature(rawBody, signature, secret);
  } catch {
    isValid = false;
  }
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    const eventType: string = event?.event;

    // For payment.captured the order id lives on the payment entity; for
    // order.paid the order entity (with our notes) is present directly.
    const orderEntity = event?.payload?.order?.entity;
    const paymentEntity = event?.payload?.payment?.entity;

    const orderId: string | undefined =
      orderEntity?.id ?? paymentEntity?.order_id;
    const paymentId: string | undefined = paymentEntity?.id;

    if (
      (eventType !== "payment.captured" && eventType !== "order.paid") ||
      !orderId
    ) {
      // Acknowledge unrelated events so Razorpay stops retrying.
      return NextResponse.json({ received: true });
    }

    // The plan/buyer are read from the order notes we set at creation — the
    // webhook payload is trusted only after signature validation above, but we
    // still re-fetch when notes are absent (payment.captured carries none).
    let notes = orderEntity?.notes;
    if (!notes?.planId || !notes?.userId) {
      const razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID!,
        key_secret: process.env.RAZORPAY_KEY_SECRET!,
      });
      const order = await razorpay.orders.fetch(orderId);
      notes = order.notes;
    }

    const planId = notes?.planId as string | undefined;
    const userId = notes?.userId as string | undefined;
    if (!planId || !userId) {
      // Not one of our orders (no notes) — acknowledge and ignore.
      return NextResponse.json({ received: true });
    }

    // paymentId may be absent on order.paid; fall back to the order id so the
    // idempotency key is still stable for that event.
    const result = await grantPlanToUser(userId, planId, paymentId ?? orderId);
    if (!result.ok) {
      console.error("Webhook grant failed:", result.reason, { orderId, planId });
      // 200 so Razorpay does not retry an unrecoverable plan-config error.
      return NextResponse.json({ received: true });
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    // 500 asks Razorpay to retry transient failures.
    return NextResponse.json({ error: "Processing error" }, { status: 500 });
  }
}
