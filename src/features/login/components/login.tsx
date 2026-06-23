"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Zap, ChevronDown } from "lucide-react";
import { useSelector } from "react-redux";

import { Button } from "@/components/ui/button";
import { CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { signInWithGoogle, signInWithGoogleRedirect, getGoogleRedirectResult } from "@/lib/firebase/auth";
import { signInWithGoogleElectron } from "@/lib/firebase/auth-electron";
import { useDesktop } from "@/hooks/useDesktop";
import { RootState } from "@/store/index";
import { AUTH_MESSAGES, AUTH_LABELS } from "@/features/login/constants";
import { userRepo } from "@/repositories/userRepo";
import { User } from "@/db/types";

const GoogleIcon = () => (
  <svg
    viewBox="-3 0 262 262"
    className="size-4"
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

export function Login() {
  const router = useRouter();
  const { setManualSession, isAuthenticated } = useAuth();
  const isLoading = useSelector((state: RootState) => state.app.loading);
  const { isDesktop, isTWA } = useDesktop();

  const [registeredUsers, setRegisteredUsers] = useState<User[]>([]);
  const registeredEmails = registeredUsers.map((u) => u.email);

  useEffect(() => {
    async function fetchUsers() {
      const users = await userRepo.getAllUsers();
      setRegisteredUsers(users);
    }
    fetchUsers();
  }, []);

  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    pin?: string;
  }>({});
  const [googleError, setGoogleError] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    if (registeredEmails.length > 0 && !email) {
      setEmail(registeredEmails[0]);
    }
  }, [registeredEmails, email]);

  const handlePinChange = (value: string) => {
    const numericValue = value.replace(/\D/g, "").slice(0, 6);
    setPin(numericValue);
    if (errors.pin) setErrors((prev) => ({ ...prev, pin: undefined }));
  };

  // Catch errors from a prior signInWithGoogleRedirect attempt (e.g. user
  // denied access on Google's consent screen and was redirected back).
  useEffect(() => {
    getGoogleRedirectResult().catch((error: unknown) => {
      if (error && (error as { code?: string }).code) {
        console.error("Google redirect sign-in error:", error);
        setGoogleError(true);
      }
    });
  }, []);

  const handleGoogleLogin = async () => {
    setGoogleError(false);
    setGoogleLoading(true);
    try {
      if (isDesktop) {
        // Electron: PKCE flow via system browser
        await signInWithGoogleElectron();
      } else if (isTWA) {
        // Android TWA: Chrome Custom Tabs blocks popups; redirect directly
        await signInWithGoogleRedirect();
      } else {
        await signInWithGoogle();
      }
    } catch (error: unknown) {
      if ((error as { code?: string }).code === "auth/popup-blocked") {
        // Browser blocked the popup (e.g. strict popup blocker); fall back to redirect
        await signInWithGoogleRedirect();
        return;
      }
      console.error("Google sign-in error:", error);
      setGoogleError(true);
      setGoogleLoading(false);
    }
  };

  const handleLocalLogin = async () => {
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

      const targetUser = await userRepo.getUser(normalizedEmail);

      if (!targetUser) {
        setErrors({ email: AUTH_MESSAGES.accountNotFound });
        return;
      }

      if (pin !== targetUser.pin) {
        setErrors({ pin: AUTH_MESSAGES.incorrectPin });
        setPin("");
        return;
      }

      setManualSession(normalizedEmail);
      router.replace("/");
    } catch (error) {
      console.error(error);
      setErrors({ email: "An unexpected error occurred. Please try again." });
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
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Zap className="size-5" />
        </div>
        <div className="text-center">Redirecting to dashboard...</div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col flex-1 min-h-0 lg:max-w-lg lg:max-h-215 lg:mx-auto">
      <div className="w-full flex-1 flex flex-col min-h-0 overflow-hidden lg:rounded-xl lg:border lg:bg-card lg:shadow-sm">
        {/* Centered, scrollable content region */}
        <div className="flex-1 flex flex-col justify-center min-h-0 overflow-y-auto overflow-x-hidden">
          <div className="flex flex-col space-y-2 px-4 sm:px-6 pt-4 sm:pt-6 pb-2 text-center">
            <div className="flex justify-center pb-2">
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Zap className="size-6" />
              </div>
            </div>
            <CardTitle className="text-2xl">Welcome back</CardTitle>
            <CardDescription className="text-base">
              Enter your PIN to unlock your dashboard.
            </CardDescription>
          </div>

          <div className="space-y-6 px-4 sm:px-6 pt-6 pb-6">
            {/* Account selector */}
            <div className="space-y-2">
              <Label>{AUTH_LABELS.account}</Label>
              {registeredEmails.length > 1 ? (
                <div className="relative">
                  <select
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setPin("");
                      setErrors({});
                    }}
                    className="w-full h-12 rounded-md border border-input bg-background px-3 pr-8 text-base appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                    data-cy="login-email-select"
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
                  <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-5 w-5 text-muted-foreground" />
                </div>
              ) : (
                <Input
                  type="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPin("");
                    setErrors({});
                  }}
                  className="h-12 text-base"
                  data-cy="login-email-input"
                />
              )}
              {email &&
                registeredUsers.find(
                  (u) => u.email === email.trim().toLowerCase(),
                ) && (
                  <p className="text-xs text-muted-foreground">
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
                >
                  <InputOTPGroup className="w-full">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        className={cn(
                          "flex-1 h-12 min-w-0 text-base font-bold",
                          errors.pin &&
                            "border-destructive aria-invalid:border-destructive",
                        )}
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              {errors.pin && (
                <p
                  className="text-sm text-destructive"
                  data-cy="login-pin-error"
                >
                  {errors.pin}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {AUTH_LABELS.pinHint}
              </p>
            </div>

            <Button
              className="h-12 w-full text-base"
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
        <div className="px-4 sm:px-6 pt-4 pb-6 shrink-0 space-y-6">
          {/* Social Login Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full gap-2 h-12 text-base"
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
              Google sign-in failed. Please try again.
            </p>
          )}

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
