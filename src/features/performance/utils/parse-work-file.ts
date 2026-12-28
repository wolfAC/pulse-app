import type { WorkWorkerMessage } from "../workers/work-history.worker";
import type { WorkParseResult } from "./work-history";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Runs the work history worker on one file. */
export function parseWorkFile(file: File): Promise<WorkParseResult> {
  if (file.size > MAX_FILE_BYTES) return Promise.reject(new Error("The file is larger than 20 MB."));
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("../workers/work-history.worker.ts", import.meta.url));
    const finish = (settle: () => void) => {
      worker.terminate();
      settle();
    };
    worker.onmessage = ({ data }: MessageEvent<WorkWorkerMessage>) => {
      if (data.type === "done") finish(() => resolve({ days: data.days, skipped: data.skipped }));
      if (data.type === "error") finish(() => reject(new Error(data.message)));
    };
    worker.onerror = () => finish(() => reject(new Error("Could not read the file.")));
    worker.postMessage({ file });
  });
}
