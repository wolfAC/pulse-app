"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Shown when the root layout itself fails, so nothing of the app can be used here: no providers, no stylesheet, no
// fonts. The same two plates as app/error.tsx, drawn by hand.
const CSS = `
body { margin: 0; font-family: Geist, system-ui, sans-serif; -webkit-font-smoothing: antialiased }
.ge { --c: 54vh; --d: 5rem; --g: .5625rem; position: fixed; inset: 0; background: #fff; color: #fff }
.ge > div { position: absolute; inset: 0; box-sizing: border-box; padding: 0 1.75rem }
.ge-top { background: #0b1736; clip-path: polygon(0 0, 100% 0, 100% calc(var(--c) + var(--d)), calc(50% - 4rem) calc(var(--c) + var(--d)), calc(50% + 4rem) var(--c), 0 var(--c)) }
.ge-low { background: #4661f8; clip-path: polygon(0 calc(var(--c) + var(--g)), calc(50% + 2.04rem) calc(var(--c) + var(--g)), calc(50% - 5.96rem) calc(var(--c) + var(--d) + var(--g)), 100% calc(var(--c) + var(--d) + var(--g)), 100% 100%, 0 100%) }
.ge h1 { position: absolute; bottom: calc(100% - var(--c) + 1.5rem); margin: 0; max-width: 11ch; font-size: clamp(2.75rem, 7vw, 6rem); line-height: 1.02; letter-spacing: -.045em }
.ge p { position: absolute; top: calc(var(--c) + var(--d) + 2.25rem); margin: 0; font-size: 1.125rem; font-weight: 500; line-height: 1.4 }
.ge button { position: absolute; right: 1.75rem; bottom: max(1.75rem, env(safe-area-inset-bottom)); left: 1.75rem; height: 4rem; padding: 0 1.375rem; border: 0; border-radius: 0; background: #fff; color: #0b1736; font-family: inherit; font-size: 1.1875rem; font-weight: 700; text-align: left; cursor: pointer }
.ge button:focus-visible { outline: 2px solid #fff; outline-offset: 3px }
@media (min-width: 48rem) { .ge button { left: auto; width: 25rem } }
`;

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <style>{CSS}</style>
        <main className="ge">
          <div className="ge-top">
            <h1>Something went wrong</h1>
          </div>
          <div className="ge-low">
            <p>Your data is safe. Load the app again.</p>
            <button type="button" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </main>
      </body>
    </html>
  );
}
