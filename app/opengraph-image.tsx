import { ImageResponse } from "next/og";

// Node runtime, prerendered at build time. The edge runtime bundles the OG
// renderer + font (~1.1 MB), which exceeds Vercel's 1 MB edge function limit.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Inlined copies of the logo mark and public/brand/zenbu-wordmark-white.svg
// (kept inline so the route has no fs dependency).
const ZENBU_MARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="17 17 86 86"><path d="M21.55 40.75H91.24L53.24 70.75H101.63A43 43 0 0 0 21.55 40.75Z" fill="#B7C5FF"/><path d="M98.45 79.25H28.76L66.76 49.25H18.37A43 43 0 0 0 98.45 79.25Z" fill="#5468FF"/></svg>',
)}`;
const ZENBU_WORDMARK = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="5 -74 284.5 75.5"><path d="M55.4 0L5.2 0L5.2-12.3L35.9-44.1L6.5-44.1L6.5-55.7L54.6-55.7L54.6-43.5L23.4-11.7L55.4-11.7L55.4 0ZM85.8 1.3Q77.3 1.3 71-2.3Q64.7-5.9 61.2-12.5Q57.7-19 57.7-27.9Q57.7-36.7 61.2-43.2Q64.7-49.7 70.9-53.4Q77.2-57 85.7-57Q94-57 100.2-53.4Q106.3-49.7 109.7-43Q113-36.2 113-26.8L113-23.7L73.8-23.7Q74.2-17.1 77.4-13.8Q80.7-10.6 86.1-10.6Q90.1-10.6 92.7-12.3Q95.4-13.9 96.5-17.4L112.2-16.4Q110-8.1 103-3.4Q95.9 1.3 85.8 1.3ZM73.8-33.3L97-33.3Q96.7-39.4 93.7-42.4Q90.6-45.5 85.7-45.5Q80.8-45.5 77.6-42.3Q74.5-39.1 73.8-33.3ZM134.6 0L119 0L119-55.7L133-55.7L133.6-39.4L131.7-39.9Q132.5-46.2 135-49.9Q137.6-53.7 141.4-55.3Q145.3-57 149.9-57Q155.9-57 160.1-54.4Q164.3-51.8 166.6-47.1Q168.8-42.3 168.8-35.9L168.8 0L153.2 0L153.2-30.7Q153.2-35.1 152.5-38.3Q151.7-41.4 149.9-43Q148-44.6 144.7-44.6Q139.8-44.6 137.2-41Q134.6-37.4 134.6-30.7L134.6 0ZM210.3 1.3Q204.5 1.3 200.2-1.3Q195.8-3.7 193.4-8.2L193.1 0L178.3 0L178.3-73.8L193.9-73.8L193.9-47.8Q196-51.7 200.3-54.3Q204.6-57 210.3-57Q217.4-57 222.6-53.4Q227.8-49.8 230.6-43.3Q233.5-36.7 233.5-27.9Q233.5-19 230.6-12.5Q227.8-5.9 222.6-2.3Q217.4 1.3 210.3 1.3ZM205.9-10.7Q211.1-10.7 214.3-15.2Q217.5-19.8 217.5-27.9Q217.5-36 214.3-40.5Q211.2-45 206-45Q202.2-45 199.4-43Q196.7-41 195.3-37.1Q193.9-33.3 193.9-27.9Q193.9-22.6 195.3-18.7Q196.7-14.9 199.4-12.8Q202.2-10.7 205.9-10.7ZM257.8 1.3Q249.2 1.3 244.3-4.3Q239.5-9.9 239.5-19.9L239.5-55.7L255.1-55.7L255.1-23.5Q255.1-17.1 257.1-14.1Q259.1-11.1 263.3-11.1Q268.1-11.1 270.8-14.4Q273.4-17.7 273.4-24.2L273.4-55.7L289-55.7L289 0L274.8 0L274.4-16L276.3-15.6Q275.1-7.3 270.4-3Q265.7 1.3 257.8 1.3Z" fill="#FFFFFF"/></svg>',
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
      {/* Logo mark */}
      <img src={ZENBU_MARK} width={150} height={150} alt="" />

      {/* Title */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* Wordmark: 284.5×75.5 viewBox */}
        <img src={ZENBU_WORDMARK} width={301} height={80} alt="Zenbu" />
        <span style={{ fontSize: 32, color: "#9AA5B8" }}>
          Track your productivity, health, and goals
        </span>
      </div>
    </div>,
    size,
  );
}
