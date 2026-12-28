"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  CUT_TEXT_ACTION,
  CutButton,
  CutChoice,
  CutHint,
  CutScreen,
  CutSpinner,
  CutTextLink,
  CutTitle,
} from "@/components/layout/cut-screen";
import { PinPad } from "@/components/ui/pin-pad";
import { AUTH_LABELS, AUTH_MESSAGES } from "@/features/login/constants";
import { useGoogleSignIn } from "@/features/login/hooks/use-google-sign-in";
import { useUsers } from "@/lib/auth/useUsers";
import { cutAway } from "@/lib/cut-transition";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { fitTitle } from "@/utils/fit-text";

import { GoogleIcon } from "./google-icon";

/** The wrong-PIN shake and the line running back (`cut-drain` in app/globals.css). */
const WRONG_MS = 850;
/** Long enough for the line to reach the end before the screen opens. */
const LINE_MS = 240;

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

export function Login() {
  const router = useRouter();
  const { isAuthenticated, setManualSession } = useAuth();
  const { users, isLoading, fetchUsers } = useUsers();
  const google = useGoogleSignIn();

  // Someone who is already signed in goes straight on, without seeing this screen.
  const [wasSignedIn] = useState(isAuthenticated);
  const [email, setEmail] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const checking = useRef(false);

  const profile = users.find((user) => user.email === email) ?? users[0];
  // Settings accepts a PIN of 4 to 6 digits, so follow the profile's own.
  const pinLength = profile?.pin?.length || 6;

  // So that the dashboard is there by the time the PIN is.
  useEffect(() => router.prefetch("/"), [router]);

  // Any way in (PIN, Google, a session that was still open) opens the plates onto the dashboard.
  useEffect(() => {
    if (!isAuthenticated) return;
    cutAway();
    router.replace("/");
  }, [isAuthenticated, router]);

  useEffect(() => {
    if (!wrong) return;
    const timer = setTimeout(() => setWrong(false), WRONG_MS);
    return () => clearTimeout(timer);
  }, [wrong]);

  const refuse = (message: string) => {
    setError(message);
    setWrong(true);
    setPin("");
  };

  const unlock = async (entered: string) => {
    if (checking.current) return;
    checking.current = true;
    try {
      // A fresh read: the PIN may have changed since the list was loaded.
      const [fresh] = await Promise.all([
        fetchUsers(),
        new Promise((resolve) => setTimeout(resolve, LINE_MS)),
      ]);
      const target = fresh.find((user) => user.email === profile?.email);
      if (target && target.pin === entered) await setManualSession(target.email);
      else refuse(AUTH_MESSAGES.incorrectPin);
    } catch (error) {
      console.error("Login failed:", error);
      refuse(AUTH_MESSAGES.unexpected);
    } finally {
      checking.current = false;
    }
  };

  const handlePin = (next: string) => {
    setPin(next);
    setError(null);
    setWrong(false);
    if (next.length === pinLength) void unlock(next);
  };

  if (isLoading || wasSignedIn) return null;

  if (!profile) {
    return (
      <CutScreen
        key="no-profile"
        screen="welcome"
        tones={["cover", "blue"]}
        upper={<CutTitle>{AUTH_MESSAGES.noProfileTitle}</CutTitle>}
        lower={
          <CutChoice text={AUTH_MESSAGES.noProfileText} error={google.error}>
            <CutButton
              onClick={google.signIn}
              ready={!google.isPending}
              disabled={google.isPending}
              icon={google.isPending ? <CutSpinner /> : <GoogleIcon className="size-24" />}
              data-cy="google-signin-button"
            >
              {google.status ?? AUTH_LABELS.google}
            </CutButton>
            <CutTextLink href="/onboarding" data-cy="login-create-account-button">
              {AUTH_LABELS.register}
            </CutTextLink>
          </CutChoice>
        }
      />
    );
  }

  const hello = greeting();
  const title = `${hello}, ${profile.name}`;

  return (
    <CutScreen
      key="pin"
      screen="login"
      tones={["cover", "blue"]}
      line={{ at: pin.length / pinLength }}
      wrong={wrong}
      upper={
        <>
          <CutTitle
            size={{
              phone: fitTitle(title, { max: 46, width: 334, lines: 3 }),
              wide: fitTitle(title, { max: 96, width: 1136, lines: 2 }),
            }}
          >
            {hello},{" "}
            {users.length > 1 ? (
              <span className="relative inline-block max-w-full rounded-sm has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-4">
                {profile.name}
                <ChevronDown className="ml-6 inline size-[0.6em]" strokeWidth={3} aria-hidden="true" />
                <select
                  aria-label={AUTH_LABELS.profile}
                  value={profile.email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setPin("");
                    setError(null);
                  }}
                  className="absolute inset-0 size-full cursor-pointer text-base tracking-normal opacity-0"
                  data-cy="login-email-select"
                >
                  {users.map((user) => (
                    <option key={user.email} value={user.email} className="bg-white text-[#0b1736]">
                      {user.name} ({user.email})
                    </option>
                  ))}
                </select>
              </span>
            ) : (
              profile.name
            )}
          </CutTitle>
          <CutHint id="login-pin-hint" lead={profile.pin ? 32 : undefined} error={error} errorCy="login-pin-error">
            {profile.pin ? AUTH_LABELS.pinHint : AUTH_MESSAGES.noPin}
          </CutHint>
        </>
      }
      lower={
        <div className="absolute inset-x-28 top-[calc(var(--l2)+(--spacing(4)))] bottom-[max(--spacing(22),env(safe-area-inset-bottom)+4px)] flex flex-col wide:inset-x-72 wide:bottom-26">
          <PinPad
            id="login-pin"
            label={AUTH_LABELS.pin}
            value={pin}
            onChange={handlePin}
            length={pinLength}
            invalid={!!error}
            describedBy="login-pin-hint"
            dataCy="login-pin-input"
            className="cut-rise -mx-14 min-h-0 flex-1 [--i:2] wide:absolute wide:inset-y-0 wide:right-0 wide:mx-0 wide:w-430"
          />
          <div className="cut-rise pt-8 [--i:3] wide:mt-auto wide:max-w-560 wide:pb-28">
            {google.error && (
              <p
                role="alert"
                className="pb-4 text-[max(13px,--spacing(14))] leading-[1.35] font-medium wide:text-[max(14px,--spacing(19))]"
              >
                {google.error}
              </p>
            )}
            <div className="flex items-center justify-between wide:flex-col wide:items-start">
              <button
                type="button"
                onClick={google.signIn}
                disabled={google.isPending}
                className={cn(CUT_TEXT_ACTION, "whitespace-nowrap")}
                data-cy="google-signin-button"
              >
                <span className="grid size-26 shrink-0 place-items-center rounded-full bg-white text-[#0b1736]">
                  {google.isPending ? <CutSpinner className="size-16" /> : <GoogleIcon className="size-17" />}
                </span>
                {google.status ?? AUTH_LABELS.google}
              </button>
              <CutTextLink href="/onboarding" data-cy="login-create-account-button">
                {AUTH_LABELS.register}
              </CutTextLink>
            </div>
          </div>
        </div>
      }
    />
  );
}
