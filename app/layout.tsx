import { StoreProvider } from "@/providers/store";
import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/providers/AuthProvider";
import { AuthGuard } from "@/providers/auth-guard";
import { AppContextProvider } from "@/providers/app-context-provider";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  title: "Pulse",
  description: "Track your productivity, health, and goals in one place",
  metadataBase: new URL("https://pulse-app-bice.vercel.app/"),
  manifest: "/manifest.json",
  openGraph: {
    title: "Pulse",
    description: "Track your productivity, health, and goals in one place",
    url: "https://pulse-app-bice.vercel.app/",
    siteName: "Pulse",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pulse",
    description: "Track your productivity, health, and goals in one place",
    images: ["/opengraph-image.png"],
  },
  // remove the manual icons block — Next.js picks up icon.tsx automatically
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
        <StoreProvider>
          <AppContextProvider>
            <AuthProvider>
              <AuthGuard>{children}</AuthGuard>
            </AuthProvider>
          </AppContextProvider>
        </StoreProvider>
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  );
}
