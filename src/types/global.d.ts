import { RazorpayOptions, RazorpayInstance } from "@/features/premium/types";

declare global {
  interface Window {
    Razorpay: {
      new (options: RazorpayOptions): RazorpayInstance;
    };
  }
}