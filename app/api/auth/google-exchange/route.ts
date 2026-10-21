import { NextResponse } from "next/server";
export { OPTIONS } from "@/lib/cors";

export async function POST(req: Request) {
  try {
    const { code, codeVerifier, redirectUri } = await req.json();

    if (!code || !codeVerifier || !redirectUri) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error("[google-exchange]", err);
      return NextResponse.json(
        { error: err.error_description ?? "Token exchange failed" },
        { status: 400 },
      );
    }

    const { id_token, access_token } = await res.json();
    return NextResponse.json({ idToken: id_token, accessToken: access_token });
  } catch (error) {
    console.error("[google-exchange]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
