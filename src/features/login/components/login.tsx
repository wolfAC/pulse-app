"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { PulseIcon } from "@/components/ui/pulse-logo";
import { getRedirectResult } from "firebase/auth";
import { useUsers } from "@/lib/auth/useUsers";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useAuth } from "@/providers/AuthProvider";
import { auth, signInWithGoogleRedirect } from "@/lib/firebase/auth";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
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
    default:
      return "Google sign-in failed. Please try again.";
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

  useEffect(() => {
    if (registeredEmails.length > 0 && !email) {
      setEmail(registeredEmails[0]);
    }
  }, [registeredEmails, email]);

  // TWA/Android sign-in uses a full-page redirect (signInWithGoogleRedirect);
  // the outcome only surfaces here, after the page reloads.
  useEffect(() => {
    getRedirectResult(auth).catch((error: unknown) => {
      console.error("Google redirect sign-in error:", error);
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
    try {
      if (isDesktop) {
        // Electron: PKCE flow via system browser
        await signInWithGoogleElectron();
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
      <div className="w-full flex-1 flex flex-col min-h-0 overflow-hidden lg:rounded-2xl lg:border lg:border-border lg:bg-card lg:shadow-surface">
        {/* Centered, scrollable content region */}
        <div className="flex-1 flex flex-col justify-center min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="flex flex-col space-y-2 px-5 sm:px-6 pt-6 sm:pt-8 pb-2 text-center">
            <div className="flex justify-center pb-3">
              <PulseIcon className="size-14" />
            </div>
            <CardTitle className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em]">
              Welcome back
            </CardTitle>
            <CardDescription className="text-[0.9375rem] dark:text-white">
              Enter your PIN to unlock your dashboard.
            </CardDescription>
          </div>

          <div className="space-y-5 px-5 sm:px-6 pt-6 pb-6">
            {/* Account selector */}
            <div className="space-y-2">
              <Label htmlFor="login-email">{AUTH_LABELS.account}</Label>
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
                    className="w-full h-11 rounded-xl border border-input bg-card px-3 pr-9 text-base appearance-none transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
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
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                </div>
              ) : registeredEmails.length === 1 ? (
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  readOnly
                  className="h-11 text-base bg-muted/50 cursor-default"
                  data-cy="login-email-input"
                />
              ) : (
                <Input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPin("");
                    setErrors({});
                  }}
                  className="h-11 text-base"
                  data-cy="login-email-input"
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                />
              )}
              {email &&
                registeredUsers.find(
                  (u) => u.email === email.trim().toLowerCase(),
                ) && (
                  <p className="text-xs text-muted-foreground dark:text-white">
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
                  className="text-sm text-destructive"
                  data-cy="login-email-error"
                >
                  {errors.email}
                </p>
              )}
            </div>

            {/* PIN */}
            <div className="space-y-2">
              <Label htmlFor="pin">{AUTH_LABELS.pin}</Label>
              <div className="w-full">
                <InputOTP
                  id="pin"
                  maxLength={6}
                  value={pin}
                  onChange={handlePinChange}
                  autoFocus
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
              </div>
              {errors.pin && (
                <p
                  id="login-pin-error"
                  role="alert"
                  className="text-sm text-destructive"
                  data-cy="login-pin-error"
                >
                  {errors.pin}
                </p>
              )}
              <p className="text-xs text-muted-foreground dark:text-white">
                {AUTH_LABELS.pinHint}
              </p>
            </div>

            <Button
              size="lg"
              className="h-11 w-full text-[0.9375rem] font-semibold"
              onClick={handleLocalLogin}
              disabled={pin.length < 6 || isLoading}
              data-cy="login-submit-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  {AUTH_MESSAGES.unlocking}
                </span>
              ) : (
                AUTH_MESSAGES.unlockDashboard
              )}
            </Button>
          </div>
        </div>

        {/* Pinned bottom actions */}
        <div className="px-5 sm:px-6 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:pb-6 shrink-0 space-y-5">
          {/* Social Login Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-background px-3 text-muted-foreground lg:bg-card">
                Or continue with
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            size="lg"
            className="w-full gap-2 h-11 text-[0.9375rem]"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
          >
            {googleLoading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <GoogleIcon />
            )}
            {googleLoading && isDesktop
              ? "Waiting for browser..."
              : googleLoading && isTWA
              ? "Redirecting..."
              : "Sign in with Google"}
          </Button>

          {googleError && (
            <p className="text-sm text-destructive text-center">
              {googleError}
            </p>
          )}

          <p className="text-sm text-center text-muted-foreground dark:text-white" data-cy="login-create-account-button">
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
