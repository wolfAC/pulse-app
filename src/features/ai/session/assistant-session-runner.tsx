"use client";

import dynamic from "next/dynamic";

import { useCurrentEmail } from "@/hooks/use-auth-email";

import { useSessionWanted } from "./session-store";
import { useOpenFromNotification } from "./use-answer-notice";

const AssistantHost = dynamic(() => import("./assistant-host"), { ssr: false });

/** In the app's frame, so the assistant goes on while other screens are open. Another account starts a new one. */
export function AssistantSessionRunner() {
  const email = useCurrentEmail();
  const wanted = useSessionWanted();
  useOpenFromNotification();
  return wanted && email ? <AssistantHost key={email} /> : null;
}
