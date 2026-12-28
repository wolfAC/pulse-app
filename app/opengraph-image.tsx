import { ImageResponse } from "next/og";

// Node runtime, prerendered at build time. The edge runtime bundles the OG
// renderer + font (~1.1 MB), which exceeds Vercel's 1 MB edge function limit.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Inlined copies of public/brand/zenbu-icon.svg and zenbu-wordmark-white.svg
// (kept inline so the route has no fs dependency).
const ZENBU_ICON = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B6BFF"/><stop offset="1" stop-color="#7A4DFF"/></linearGradient></defs><rect width="100" height="100" rx="22.5" fill="#0B1736"/><g transform="translate(28.15 -21.25) scale(0.95)"><path d="M0 50H42V58.25L15 90H20V100H0V91.75L27 60H0Z" fill="#FFFFFF"/><path d="M20 90H46L36 100H20Z" fill="url(#a)"/></g></svg>',
)}`;
const ZENBU_WORDMARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 22 261.5 79"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3B6BFF"/><stop offset="1" stop-color="#7A4DFF"/></linearGradient></defs><path d="M0 50H42V58.25L15 90H20V100H0V91.75L27 60H0Z" fill="#FFFFFF"/><path d="M20 90H46L36 100H20Z" fill="url(#a)"/><g fill="none" stroke="#FFFFFF" stroke-width="10"><path d="M92 75A19.5 21 0 1 0 85.55 90.61"/><path d="M109.5 100V50M109.5 75A17 21 0 0 1 143.5 75V100"/><path d="M163 75A21 21 0 1 1 163 75.04"/><path d="M222.5 50V75A17 21 0 0 0 256.5 75V50M256.5 50V100"/></g><path d="M158 32L168 22V100H158Z" fill="#FFFFFF"/><rect x="53" y="71.5" width="44" height="8" fill="#FFFFFF"/></svg>',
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
      <img src={ZENBU_ICON} width={140} height={140} alt="" />

      {/* Title */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* Wordmark: 261.5×79 viewBox */}
        <img src={ZENBU_WORDMARK} width={302} height={91} alt="Zenbu" />
        <span style={{ fontSize: 32, color: "#9AA5B8" }}>
          Track your productivity, health, and goals
        </span>
      </div>
    </div>,
    size,
  );
}
