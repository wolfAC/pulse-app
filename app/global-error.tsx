"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useState } from "react";

import { DEFAULT_PRIMARY_COLOR } from "@/lib/prefs/types";

// Rendered outside all providers, so it can't read prefs; use the default brand color.
function readTheme() {
  const primary = DEFAULT_PRIMARY_COLOR;
  if (typeof window === "undefined") {
    return { isDark: true, primary };
  }
  try {
    // next-themes persists the chosen theme under "theme".
    const t = localStorage.getItem("theme") || "dark";
    const isDark =
      t === "dark" ||
      (t === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    return { isDark, primary };
  } catch {
    return { isDark: true, primary };
  }
}

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  const [theme, setTheme] = useState({
    isDark: true,
    primary: "oklch(0.65 0.2 250)",
  });

  useEffect(() => {
    Sentry.captureException(error);
    setTheme(readTheme());
  }, [error]);

  const bg = theme.isDark ? "oklch(0.098 0 0)" : "oklch(0.98 0 0)";
  const fg = theme.isDark ? "oklch(0.95 0 0)" : "oklch(0.1 0 0)";
  const muted = theme.isDark ? "oklch(0.55 0 0)" : "oklch(0.5 0 0)";
  const destructiveBg =
    "color-mix(in oklch, oklch(0.55 0.22 25) 15%, transparent)";

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          backgroundColor: bg,
          color: fg,
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1.5rem",
            padding: "1rem",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: "10rem",
              height: "10rem",
              borderRadius: "1.5rem",
              backgroundColor: destructiveBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              style={{
                width: "5rem",
                height: "5rem",
                color: "oklch(0.55 0.22 25)",
              }}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>

          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}
          >
            <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600 }}>
              Something went wrong
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: "0.875rem",
                color: muted,
                maxWidth: "24rem",
              }}
            >
              An unexpected error occurred. It has been reported and we&apos;ll
              look into it.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              height: "2.25rem",
              padding: "0 1rem",
              borderRadius: "0.5rem",
              fontSize: "0.875rem",
              fontWeight: 500,
              backgroundColor: theme.primary,
              color: "oklch(0.98 0 0)",
              border: "none",
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
        </div>
      </body>
    </html>
  );
}
