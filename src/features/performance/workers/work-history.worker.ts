/**
 * Parses an imported work history file off the main thread.
 *
 * Message in:  { file: File }
 * Messages out: WorkWorkerMessage
 */
import { parseWorkHistory, type WorkParseResult } from "../utils/work-history";

export type WorkWorkerMessage =
  | { type: "progress"; value: number }
  | ({ type: "done" } & WorkParseResult)
  | { type: "error"; message: string };

const post = (message: WorkWorkerMessage) => self.postMessage(message);

self.onmessage = async (event: MessageEvent<{ file: File }>) => {
  try {
    const text = await event.data.file.text();
    post({ type: "done", ...parseWorkHistory(text, (value) => post({ type: "progress", value })) });
  } catch (error) {
    post({ type: "error", message: error instanceof Error ? error.message : "Could not read the file." });
  }
};
