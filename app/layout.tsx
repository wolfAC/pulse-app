import { AuthProvider } from "@/providers/AuthProvider";
import { AuthGuard } from "@/providers/auth-guard";
import { AppProviders } from "@/providers/app-providers";
import { QueryProvider } from "@/providers/query-provider";
import { AnalyticsProvider } from "@/providers/analytics-provider";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { DesktopBridge } from "@/providers/desktop-bridge";
import { SplashScreen } from "@/providers/splash-screen";
import { MobileProvider } from "@/contexts/mobile-context";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Zenso",
  description: "Track your productivity, health, and goals in one place",
  metadataBase: new URL("https://pulse-app-bice.vercel.app/"),
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Zenso",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    title: "Zenso",
    description: "Track your productivity, health, and goals in one place",
    url: "https://pulse-app-bice.vercel.app/",
    siteName: "Zenso",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Zenso",
    description: "Track your productivity, health, and goals in one place",
    images: ["/opengraph-image"],
  },
  // remove the manual icons block — Next.js picks up icon.tsx automatically
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  interactiveWidget: "resizes-content",
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080E1B" },
    { media: "(prefers-color-scheme: light)", color: "#F1F4FA" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`dark ${geist.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-background text-foreground font-sans antialiased">
        {/* Inside Tauri, flag the document as "launching" so the splash (CSS in
            globals.css) is shown on the very first paint. This must be a real inline
            script: next/script's beforeInteractive is queued and only runs after the JS
            bundle loads, which let the page's own dark background flash first. */}
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html:
              'if("__TAURI_INTERNALS__"in window){var h=document.documentElement;h.classList.add("is-splash");' +
              // Android only: the system splash already shows the logo, so ours starts with it in place.
              'if(window.PulseNative)h.classList.add("splash-native");' +
              // Splash colours follow the saved theme (next-themes key "theme"; default "system" = the OS).
              // On Android they follow the phone, like the system splash that ours takes over from.
              'try{var t=window.PulseNative?"system":localStorage.getItem("theme")||"system";if(t==="light"||(t==="system"&&matchMedia("(prefers-color-scheme: light)").matches))h.classList.add("splash-light")}catch(e){}' +
              // Unless the opening screen wears the colours of the settings: "background,mark,accent,light".
              'try{var c=(window.PulseNative.splashColours()||"").split(",");if(c[3]){["bg","mark","accent","word"].forEach(function(n,i){h.style.setProperty("--splash-"+n,c[i<3?i:1])});h.classList.toggle("splash-light",c[3]==="light")}}catch(e){}}' +
              // Android only: tell the native shell the splash is in the DOM, so it can drop the system splash.
              'document.addEventListener("DOMContentLoaded",function(){window.PulseNative&&window.PulseNative.splashReady()})',
          }}
        />
        <DesktopBridge />
        <SplashScreen />
        <QueryProvider>
          <AppProviders>
            <MobileProvider>
              <AnalyticsProvider>
                <AuthProvider>
                  <AuthGuard>{children}</AuthGuard>
                  {process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_VERCEL_ENV && <SpeedInsights />}
                  {process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_VERCEL_ENV && <Analytics />}
                </AuthProvider>
              </AnalyticsProvider>
            </MobileProvider>
          </AppProviders>
        </QueryProvider>
      </body>
    </html>
  );
}
