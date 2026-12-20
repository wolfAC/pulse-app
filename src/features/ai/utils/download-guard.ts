/**
 * True while a model download is running. A download outlives the screen that started it, so this is
 * a plain runtime guard (not UI state): it stops a second download from starting, and tells crash
 * recovery that the "loading" marker belongs to a live download, not to a crash.
 */
let running = false;

export const isModelDownloadRunning = () => running;
export const setModelDownloadRunning = (value: boolean) => {
  running = value;
};
