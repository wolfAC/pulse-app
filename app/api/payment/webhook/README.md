# Razorpay Webhook

## Webhook URL

Register this URL in the Razorpay Dashboard:

```
https://[domain]/api/payment/webhook
```

For production: `https://pulse-app-bice.vercel.app/api/payment/webhook`

## Events to subscribe

- `payment.captured`
- `order.paid`

Both events call the same idempotent `grantPlanToUser` helper that the browser
verification path uses. A payment processed by both paths is granted exactly once.

## Required environment variable

```
RAZORPAY_WEBHOOK_SECRET=<signing secret from Dashboard -> Settings -> Webhooks>
```

This is a server-only variable. Never prefix it with `NEXT_PUBLIC_`.

## Registration steps

1. Go to Razorpay Dashboard -> Settings -> Webhooks.
2. Click "Add New Webhook".
3. Enter the webhook URL above.
4. Enter the secret (must match the value of `RAZORPAY_WEBHOOK_SECRET` in your
   environment).
5. Check the `payment.captured` and `order.paid` events.
6. Save.
7. Set `RAZORPAY_WEBHOOK_SECRET` in Vercel -> Project -> Settings ->
   Environment Variables (Production scope only).
8. Redeploy so the new variable is picked up.
9. Make a test payment and verify the webhook shows `200` in Dashboard ->
   Settings -> Webhooks -> Recent Deliveries and that the Firestore `users/{uid}`
   document is updated with `planId`.

## How idempotency works

Before writing to Firestore the handler calls `grantPlanToUser`, which reads
the current `paymentId` field on `users/{uid}`. If it already equals the
incoming payment id the function returns `{ alreadyGranted: true }` without
writing. This means replaying the same webhook event or hitting both the browser
redirect path and the webhook path for the same payment is always a no-op on the
second call.
