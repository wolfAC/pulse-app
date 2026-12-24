"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronDown } from "lucide-react";
import { AuthCardBanner, MOBILE_TITLE_ACCENT } from "@/components/layout/auth-split-layout";
import { cn } from "@/lib/utils";
import { PulseIcon } from "@/components/ui/pulse-logo";
import { getRedirectResult } from "firebase/auth";
import { useUsers } from "@/lib/auth/useUsers";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PinField } from "@/components/ui/pin-field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useAuth } from "@/providers/AuthProvider";
import { auth, signInWithGoogleRedirect } from "@/lib/firebase/auth";
import {
  hasNativeGoogleSignIn,
  NativeSignInUnavailableError,
  signInWithGoogleNative,
} from "@/lib/firebase/auth-android";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
import { signInWithGoogleIOS } from "@/lib/firebase/auth-ios";
import { isIOS } from "@/lib/desktop/tauri-bridge";
import { signInWithGoogleWebPopup } from "@/lib/firebase/auth-web-popup";
import { useDesktop } from "@/hooks/useDesktop";
import { AUTH_MESSAGES, AUTH_LABELS } from "@/features/login/constants";

const GoogleIcon = () => (
  <svg
    viewBox="-3 0 262 262"
    className="size-4"
    aria-hidden="true"
    xmlns="http://www.w3.org/2000/svg"
    preserveAspectRatio="xMidYMid"
  >
    <path
      d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622 38.755 30.023 2.685.268c24.659-22.774 38.875-56.282 38.875-96.027"
      fill="#4285F4"
    />
    <path
      d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055-34.523 0-63.824-22.773-74.269-54.25l-1.531.13-40.298 31.187-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1"
      fill="#34A853"
    />
    <path
      d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82 0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602l42.356-32.782"
      fill="#FBBC05"
    />
    <path
      d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0 79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251"
      fill="#EB4335"
    />
  </svg>
);

// Maps Firebase Auth error codes to user-facing copy, shared by the popup and
// TWA redirect sign-in paths. Returns null for errors that don't warrant a
// message (e.g. the user intentionally closing the sign-in popup).
function getGoogleSignInErrorMessage(error: unknown): string | null {
  const code = (error as { code?: string }).code;
  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return null;
    case "auth/popup-blocked":
      return "Pop-up was blocked. Please allow pop-ups for this site and try again.";
    case "auth/network-request-failed":
      return "Check your internet connection and try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email using a different sign-in method.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact support for help.";
    default: {
      const detail = (error as { message?: string }).message;
      return detail ? `Google sign-in failed: ${detail}` : "Google sign-in failed.";
    }
  }
}

export function Login() {
  const router = useRouter();
  const { setManualSession, isAuthenticated } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const { isDesktop, isTWA } = useDesktop();

  const { users: registeredUsers, fetchUsers } = useUsers();
  const registeredEmails = registeredUsers.map((u) => u.email);

  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    pin?: string;
  }>({});
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [viaBrowser, setViaBrowser] = useState(false);

  useEffect(() => {
    if (registeredEmails.length > 0 && !email) {
      setEmail(registeredEmails[0]);
    }
  }, [registeredEmails, email]);

  // TWA/Android sign-in uses a full-page redirect (signInWithGoogleRedirect);
  // the outcome only surfaces here, after the page reloads.
  // Skipped in the Tauri/desktop shell, which signs in via the loopback flow
  // and where getRedirectResult rejects with auth/argument-error.
  useEffect(() => {
    if (window.desktop) return;
    getRedirectResult(auth).catch((error: unknown) => {
      console.error("Google redirect sign-in error:", error);
      if (auth.currentUser) return;
      const message = getGoogleSignInErrorMessage(error);
      if (message) setGoogleError(message);
    });
  }, []);

  const handlePinChange = (value: string) => {
    const numericValue = value.replace(/\D/g, "").slice(0, 6);
    setPin(numericValue);
    if (errors.pin) setErrors((prev) => ({ ...prev, pin: undefined }));
  };

  const handleGoogleLogin = async () => {
    setGoogleError(null);
    setGoogleLoading(true);
    setViaBrowser(false);
    try {
      if (isDesktop && isIOS()) {
        // iOS: the system's in-app sign-in sheet. The loopback flow can't work here
        // because iOS suspends the app while the browser is in front.
        await signInWithGoogleIOS();
      } else if (isDesktop) {
        // Android: native account sheet first; browser (loopback + deep-link
        // return) only when it isn't available or isn't configured.
        let done = false;
        if (hasNativeGoogleSignIn()) {
          try {
            await signInWithGoogleNative();
            done = true;
          } catch (e) {
            if (!(e instanceof NativeSignInUnavailableError)) throw e;
            console.warn("Native Google sign-in unavailable, using browser:", e.message);
          }
        }
        // Desktop / fallback: PKCE flow via system browser
        if (!done) {
          setViaBrowser(true);
          await signInWithGoogleElectron();
        }
      } else if (isTWA) {
        // Android TWA: Chrome Custom Tabs blocks popups; use full-page redirect
        await signInWithGoogleRedirect();
      } else {
        // Web: open a small OAuth window synchronously so the browser never
        // considers it unprompted (signInWithPopup breaks this with its async iframe setup)
        await signInWithGoogleWebPopup();
      }
    } catch (error: unknown) {
      console.error("Google sign-in error:", error);
      // Firebase may already have signed the user in (the auth listener will
      // redirect); a late rejection from the bridge must not show "failed".
      if (auth.currentUser) return;
      const message = getGoogleSignInErrorMessage(error);
      if (message) setGoogleError(message);
      setGoogleLoading(false);
    }
  };

  const handleLocalLogin = async () => {
    setIsLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const newErrors: { email?: string; pin?: string } = {};

      if (!email.trim()) {
        newErrors.email = AUTH_MESSAGES.emailRequired;
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        newErrors.email = AUTH_MESSAGES.emailInvalid;
      }

      if (pin.length !== 6) {
        newErrors.pin = AUTH_MESSAGES.pinRequired;
      } else if (!/^\d{6}$/.test(pin)) {
        newErrors.pin = AUTH_MESSAGES.pinNumericOnly;
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        return;
      }

      const targetUser = (await fetchUsers()).find((u) => u.email === normalizedEmail);

      if (!targetUser) {
        setErrors({ email: AUTH_MESSAGES.accountNotFound });
        return;
      }

      if (pin !== targetUser.pin) {
        setErrors({ pin: AUTH_MESSAGES.incorrectPin });
        setPin("");
        return;
      }

      await setManualSession(normalizedEmail);
      router.replace("/");
    } catch (error) {
      console.error(error);
      setErrors({ email: "An unexpected error occurred. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthenticated, router]);

  if (isAuthenticated) {
    return (
      <div className="flex items-center justify-center flex-col gap-2.5 h-full flex-1">
        <PulseIcon className="size-12" />
        <div className="text-center text-sm text-muted-foreground">Redirecting to dashboard...</div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col flex-1 min-h-0 lg:max-w-lg lg:max-h-215 lg:mx-auto">
      <div className="w-full flex-1 flex flex-col min-h-0 overflow-hidden lg:rounded-3xl lg:border lg:border-white/15 lg:bg-card/90 dark:lg:bg-card/70 lg:backdrop-blur-xl lg:backdrop-saturate-150 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_24px_60px_-14px_rgba(0,0,0,0.55)]">
        <AuthCardBanner />
        {/* Scrollable content region */}
        <div className="flex-1 flex flex-col justify-start min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="flex flex-col space-y-2 px-5 sm:px-6 pt-2 sm:pt-7 lg:pt-4 pb-2 text-left">
            <CardTitle className={cn("text-[1.625rem] font-bold leading-tight tracking-tight max-lg:text-[2rem] max-lg:font-extrabold max-lg:w-fit", MOBILE_TITLE_ACCENT)}>
              Welcome back
            </CardTitle>
            <CardDescription className="text-[0.9375rem] max-lg:mt-2">
              Enter your PIN to unlock your dashboard.
            </CardDescription>
          </div>

          <div className="space-y-5 px-5 sm:px-6 pt-6 pb-6 lg:pt-3 lg:pb-3">
            {/* Account selector */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="login-email" className="sr-only">
                {AUTH_LABELS.account}
              </Label>
              {registeredEmails.length > 1 ? (
                <div className="relative">
                  <select
                    id="login-email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setPin("");
                      setErrors({});
                    }}
                    className="w-full h-12 rounded-xl border border-input bg-card px-4 pr-10 text-base appearance-none transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    data-cy="login-email-select"
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? "login-email-error" : undefined}
                  >
                    {registeredEmails.map((e) => {
                      const user = registeredUsers.find((u) => u.email === e);
                      return (
                        <option key={e} value={e}>
                          {user?.name} ({e})
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" aria-hidden="true" />
                </div>
              ) : registeredEmails.length === 1 ? (
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  readOnly
                  className="h-12 text-base bg-muted/50 cursor-default"
                  data-cy="login-email-input"
                />
              ) : (
                <Input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPin("");
                    setErrors({});
                  }}
                  className="h-12 text-base"
                  data-cy="login-email-input"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                />
              )}
              {email &&
                registeredUsers.find(
                  (u) => u.email === email.trim().toLowerCase(),
                ) && (
                  <p className="px-4 text-xs text-muted-foreground">
                    Signed in as{" "}
                    <span className="font-medium text-foreground">
                      {
                        registeredUsers.find(
                          (u) => u.email === email.trim().toLowerCase(),
                        )?.name
                      }
                    </span>
                  </p>
                )}
              {errors.email && (
                <p
                  id="login-email-error"
                  role="alert"
                  className="px-4 text-sm text-destructive"
                  data-cy="login-email-error"
                >
                  {errors.email}
                </p>
              )}
            </div>

            {/* PIN */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pin" className="sr-only">
                {AUTH_LABELS.pin}
              </Label>
              <PinField hasValue={pin.length > 0} invalid={!!errors.pin}>
                <InputOTP
                  id="pin"
                  maxLength={6}
                  value={pin}
                  onChange={handlePinChange}
                  containerClassName="w-full"
                  data-cy="login-pin-input"
                  aria-invalid={!!errors.pin}
                  aria-describedby={errors.pin ? "login-pin-error" : undefined}
                >
                  <InputOTPGroup className="w-full">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        aria-invalid={errors.pin ? true : undefined}
                        className="flex-1 h-12 min-w-0 text-base font-bold"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </PinField>
              {/* The error replaces the hint line instead of stacking with it */}
              {errors.pin ? (
                <p
                  id="login-pin-error"
                  role="alert"
                  className="px-4 text-xs text-destructive"
                  data-cy="login-pin-error"
                >
                  {errors.pin}
                </p>
              ) : (
                <p className="px-4 text-xs text-muted-foreground">
                  {AUTH_LABELS.pinHint}
                </p>
              )}
            </div>

            <Button
              size="lg"
              className="h-12 w-full text-[0.9375rem] font-semibold"
              onClick={handleLocalLogin}
              disabled={pin.length < 6 || isLoading}
              data-cy="login-submit-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  {AUTH_MESSAGES.unlocking}
                </span>
              ) : (
                AUTH_MESSAGES.unlockDashboard
              )}
            </Button>
          </div>
        </div>

        {/* Pinned bottom actions */}
        <div className="px-5 sm:px-6 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pt-2 lg:pb-5 shrink-0 space-y-5 lg:space-y-4">
          {/* Social Login Divider */}
          {/* Lines flank the label (no filled label background, so it works on glass) */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            <span>Or continue with</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            variant="outline"
            size="lg"
            className={cn(
              "w-full gap-2 h-auto min-h-12 whitespace-normal py-2 text-[0.9375rem]",
              googleError &&
                !googleLoading &&
                "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive",
            )}
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            data-cy="google-signin-button"
          >
            {googleLoading ? (
              <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : googleError ? (
              <AlertCircle className="size-4" aria-hidden="true" />
            ) : (
              <GoogleIcon />
            )}
            {googleLoading && isDesktop
              ? viaBrowser
                ? "Waiting for browser..."
                : "Signing in..."
              : googleLoading && isTWA
              ? "Redirecting..."
              : googleLoading
              ? "Sign in with Google"
              : googleError ?? "Sign in with Google"}
            {googleError && !googleLoading && (
              <span className="sr-only"> Select to try again.</span>
            )}
          </Button>
          {/* Announce the failure; the visible message lives inside the button */}
          <p role="alert" className="sr-only">
            {googleError}
          </p>

          <p className="text-sm text-center text-muted-foreground" data-cy="login-create-account-button">
            {AUTH_LABELS.newToPulse}{" "}
            <Link href="/onboarding" className="text-primary font-medium hover:underline">
              {AUTH_LABELS.createAccount}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
