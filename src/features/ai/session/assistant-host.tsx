import { useLayoutEffect } from "react";

import { publishSession } from "./session-store";
import { useAssistantSession } from "./use-assistant-session";

/** Runs the assistant without showing anything. Mounted by AssistantSessionRunner, in the app's frame. */
export default function AssistantHost() {
  const session = useAssistantSession();
  useLayoutEffect(() => publishSession(session));
  useLayoutEffect(() => () => publishSession(null), []);
  return null;
}
