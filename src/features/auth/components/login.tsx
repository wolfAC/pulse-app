"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { cn } from "@/lib/utils";
import { RootState } from "@/store/index";
import { setLoading } from "@/store/slices/app";
import { login } from "@/store/slices/auth";
import { ArrowRight, ChevronDown, UserPlus, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AUTH_MESSAGES, AUTH_LABELS } from "@/features/auth/constants/auth.constants";

export function Login() {
  const router = useRouter();
  const dispatch = useDispatch();

  const isLoading = useSelector((state: RootState) => state.app.loading);
  const users = useSelector((state: RootState) => state.auth.users);
  const registeredEmails = Object.keys(users);

  const [email, setEmail] = useState(registeredEmails[0] ?? "");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<{
    email?: string;
    pin?: string;
  }>({});

  const handlePinChange = (value: string) => {
    const numericValue = value.replace(/\D/g, "").slice(0, 6);
    setPin(numericValue);
    if (errors.pin) setErrors((prev) => ({ ...prev, pin: undefined }));
  };

  const handleLogin = () => {
    const normalizedEmail = email.trim().toLowerCase();
    const newErrors: { email?: string; pin?: string } = {};

    if (!email.trim()) {
      newErrors.email = AUTH_MESSAGES.emailRequired;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = AUTH_MESSAGES.emailInvalid;
    }

    if (pin.length !== 6) {
      newErrors.pin = AUTH_MESSAGES.pinRequired;
    } else if (!/^\d+$/.test(pin)) {
      newErrors.pin = AUTH_MESSAGES.pinNumericOnly;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const user = users[normalizedEmail];

    if (!user) {
      setErrors({ email: AUTH_MESSAGES.accountNotFound });
      return;
    }

    if (pin !== user.pin) {
      setErrors({ pin: AUTH_MESSAGES.incorrectPin });
      setPin("");
      return;
    }

    dispatch(setLoading(true));
    dispatch(login({ email: normalizedEmail }));
    router.replace("/");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      {/* App brand */}
      <div className="flex items-center gap-2.5 mb-8">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Zap className="size-5" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-semibold text-base">Pulse</span>
          <span className="text-xs text-muted-foreground">Dashboard</span>
        </div>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2 pb-2 text-center">
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription className="text-base">
            Enter your PIN to unlock your dashboard.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Account selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium">
              {AUTH_LABELS.account}
            </label>
            {registeredEmails.length > 1 ? (
              <div className="relative">
                <select
                  data-cy="login-email-select"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPin("");
                    setErrors({});
                  }}
                  className="w-full h-12 rounded-md border border-input bg-background px-3 pr-8 text-base appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {registeredEmails.map((e) => (
                    <option key={e} value={e}>
                      {users[e].name} ({e})
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-5 w-5 text-muted-foreground" />
              </div>
            ) : (
              <Input
                data-cy="login-email-input"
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
              />
            )}
            {email && users[email.trim().toLowerCase()] && (
              <p className="text-xs text-muted-foreground">
                Signed in as{" "}
                <span className="font-medium text-foreground">
                  {users[email.trim().toLowerCase()].name}
                </span>
              </p>
            )}
          </div>

          {/* PIN */}
          <div className="space-y-2">
            <label
              htmlFor="pin"
              className="text-sm font-medium flex items-center gap-1.5"
            >
              {AUTH_LABELS.pin}
            </label>
            <div className="w-full">
              <InputOTP
                id="pin"
                data-cy="login-pin-input"
                maxLength={6}
                value={pin}
                onChange={handlePinChange}
                autoFocus
                containerClassName="w-full"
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
              <p className="text-sm text-destructive" data-cy="login-pin-error">
                {errors.pin}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {AUTH_LABELS.pinHint}
            </p>
          </div>

          <Button
            size="lg"
            className="h-14 w-full text-base"
            onClick={handleLogin}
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

          {/* Create account banner */}
          <div className="flex items-center justify-between px-3 py-2.5 rounded-lg border bg-secondary/50">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <UserPlus className="size-4 shrink-0" />
              <span>{AUTH_LABELS.newToPulse}</span>
            </div>
            <button
              type="button"
              onClick={() => router.push("/onboarding")}
              className="text-sm font-medium text-primary hover:underline flex items-center gap-1 shrink-0 ml-3"
            >
              {AUTH_LABELS.createAccount} <ArrowRight className="size-3.5" />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
