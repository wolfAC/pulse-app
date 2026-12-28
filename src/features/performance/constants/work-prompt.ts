export interface WorkPromptOptions {
  /** Git author emails, comma separated. */
  emails: string;
  /** YYYY-MM-DD for a single day; omit for the full history. */
  date?: string;
}

/** The instructions the person pastes into their coding agent. */
export function buildWorkPrompt({ emails, date }: WorkPromptOptions): string {
  const authors = emails.trim() || "<my git author email>";
  const scope = date ? `only the local date ${date}` : "my complete history, from my first commit until today";
  const file = date ? `zenbu-work-${date}.ndjson` : "zenbu-work-history.ndjson";

  return `Collect my work history and write it to a file named ${file}. Scope: ${scope}.

Sources
1. Git: every repository I name (ask me which folders if unsure), all branches. Include only commits whose author email is one of: ${authors}. Skip merge commits. Use the author date in local time, for example: git log --all --no-merges --author="<email>" --date=format-local:"%Y-%m-%d %H:%M" --numstat
2. Plane: my work items with their state, estimate, logged time and activity. If you have no Plane access, use git only and tell me.

Output format: NDJSON, one JSON object per line, no surrounding array, no Markdown fence, no comments.
Line 1 is the header:
{"type":"header","format":"zenbu-work-history","version":1}
Then one line per local date that has activity, oldest first:
{"type":"day","date":"YYYY-MM-DD","commits":[{"at":"HH:MM","repo":"name","msg":"subject line","add":10,"del":2,"ticket":"ABC-12"}],"tickets":[{"id":"ABC-12","title":"short title","done":true,"reopened":false,"estimateHours":4,"loggedHours":2.5}],"strengths":["..."],"improvements":["..."],"summary":"one sentence on the day"}

Rules
- "at" is 24-hour local time. "add" and "del" are line counts.
- "ticket" is the work item a commit belongs to; leave it out if you cannot tell. Every such ID must also appear in that day's "tickets".
- "done" means the item reached a completed state. "reopened" means it was moved back after being completed, or its work was reverted.
- "loggedHours" is the time logged on that date only. Leave it and "estimateHours" out if Plane has none. Never guess them.
- "strengths" and "improvements": at most 3 each per day, short, specific and based on what you saw. Leave empty if there is nothing real to say.
- Do not include code, diffs, secrets, tokens, customer names or other people's personal details.
- Do not invent commits, tickets or times.
- Write the file with a script rather than by hand, then check that every line parses as JSON and tell me where the file is.`;
}
