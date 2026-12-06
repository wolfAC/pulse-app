import { ImageResponse } from "next/og";

// Node runtime, prerendered at build time. The edge runtime bundles the OG
// renderer + font (~1.1 MB), which exceeds Vercel's 1 MB edge function limit.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Inlined copies of public/brand/pulse-icon.svg and pulse-wordmark-white.svg
// (kept inline so the route has no fs dependency).
const PULSE_ICON = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B6BFF"/><stop offset="1" stop-color="#7A4DFF"/></linearGradient></defs><rect width="100" height="100" rx="22.5" fill="#0B1736"/><g transform="translate(31.62 -18.19) scale(0.7838)"><path d="M0 50H10V100H0Z" fill="#FFFFFF"/><path d="M0 100H10V116L0 126Z" fill="url(#a)"/><path d="M5 75A21 21 0 1 1 5 75.04" fill="none" stroke="#FFFFFF" stroke-width="10"/></g></svg>',
)}`;
const PULSE_WORDMARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 22 221 104"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B6BFF"/><stop offset="1" stop-color="#7A4DFF"/></linearGradient></defs><path d="M0 50H10V100H0Z" fill="#FFFFFF"/><path d="M0 100H10V116L0 126Z" fill="url(#a)"/><path d="M5 75A21 21 0 1 1 5 75.04" fill="none" stroke="#FFFFFF" stroke-width="10"/><g fill="none" stroke="#FFFFFF" stroke-width="10"><path d="M65 50V75A17 21 0 0 0 99 75V50M99 50V100"/><path d="M161 60.5C158.5 56 153.5 54 148.5 54C141 54 136 57.5 136 63.5C136 69.5 141.5 72.5 148.5 75C155.5 77.5 161.5 80.5 161.5 86.5C161.5 92.5 156 96 148.5 96C143.5 96 138 94 135 89.5"/><path d="M216 75A19.5 21 0 1 0 209.55 90.61"/></g><path d="M113.5 32L123.5 22V100H113.5Z" fill="#FFFFFF"/><rect x="177" y="71.5" width="43.8" height="8" fill="#FFFFFF"/></svg>',
)}`;

export default function OGImage() {
  return new ImageResponse(
    <div
      style={{
        background: "radial-gradient(60% 70% at 50% 0%, #1B2A55 0%, #080E1B 70%)",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        fontFamily: "sans-serif",
      }}
    >
      {/* Icon */}
      <img src={PULSE_ICON} width={140} height={140} alt="" />

      {/* Title */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 12,
        }}
      >
        {/* Wordmark: 221×104 viewBox */}
        <img src={PULSE_WORDMARK} width={255} height={120} alt="Pulse" />
        <span style={{ fontSize: 32, color: "#9AA5B8" }}>
          Track your productivity, health, and goals
        </span>
      </div>
    </div>,
    size,
  );
}
