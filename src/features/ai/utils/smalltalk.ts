import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain } from "../types";

const GREETING = /^(hi|hii+|hello|hey|heya|hola|yo|namaste|good\s+(morning|afternoon|evening|night))\b[\s,!.?]*(there|assistant|pulse)?[\s!.?]*$/i;
const THANKS = /^(thanks|thank\s+you|thx|ty|ok(ay)?|cool|great|nice|got\s+it|awesome)\b[\s!.?]*(a\s+lot|so\s+much)?[\s!.?]*$/i;
const HELP = /^(help|what\s+can\s+you\s+do|what\s+do\s+you\s+do|who\s+are\s+you|how\s+do\s+(i|you)\s+use\s+this|what\s+can\s+i\s+ask)\b[\s!.?]*(me)?[\s!.?]*$/i;

export type SmalltalkKind = "greeting" | "thanks" | "help";

/** Recognises greetings, thanks and "what can you do?", which need neither data nor a model. */
export function classifySmalltalk(question: string): SmalltalkKind | null {
  const q = question.trim();
  if (!q || q.length > 60) return null;
  if (HELP.test(q)) return "help";
  if (GREETING.test(q)) return "greeting";
  if (THANKS.test(q)) return "thanks";
  return null;
}

/** A short reply written in code, so it is instant and never wrong about the user's data. */
export function smalltalkReply(kind: SmalltalkKind, domain: AIDomain): string {
  const config = DOMAIN_CONFIG[domain];
  const examples = config.prompts.slice(0, 3).map((p) => `"${p}"`).join(", ");
  if (kind === "thanks") return "You're welcome. Ask me anything else about your " + config.label.toLowerCase() + ".";
  const intro = kind === "greeting" ? "Hi! " : "";
  return `${intro}I can answer questions about your ${config.label.toLowerCase()}, using only what is on this device. For example: ${examples}.`;
}
