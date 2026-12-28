/** `on` opens the old screen to uncover the next one, `back` closes the next one over it. */
type CutWay = "on" | "back";

/** How long the plates of a new screen take to close (`cut-lock-*` in app/globals.css). */
const LOCK_MS = 640;
/** A page that still isn't there after this long is not worth hiding the old one for. */
const GIVE_UP_MS = 6000;

let way: CutWay | null = null;

/** How a cut screen that is appearing now comes in: `lock` closes its plates, `under` waits to be uncovered. */
export function cutEntrance(): "lock" | "under" {
  const underSplash = document.documentElement.classList.contains("is-splash");
  return underSplash || way === "on" ? "under" : "lock";
}

/**
 * Call right before leaving a cut screen, for the next question, another page or the dashboard. A still copy of
 * the screen takes its place, so the move runs across the change of page: once the real one is gone, the copy
 * parts along the cut (`on`), or stays below while the next screen closes over it (`back`).
 */
export function cutAway(to: CutWay = "on"): void {
  const live = document.querySelector<HTMLElement>(".cut:not([data-still])");
  if (!live || document.documentElement.classList.contains("is-splash")) return;

  document.querySelectorAll(".cut[data-still]").forEach((old) => old.remove());
  const still = stillOf(live);
  still.dataset.still = to;
  document.body.append(still);
  way = to;

  const started = performance.now();
  const wait = () => {
    if (live.isConnected && performance.now() - started < GIVE_UP_MS) requestAnimationFrame(wait);
    else void play(still, to);
  };
  requestAnimationFrame(wait);
}

async function play(still: HTMLElement, to: CutWay): Promise<void> {
  if (to === "back") {
    await new Promise((resolve) => setTimeout(resolve, LOCK_MS));
  } else {
    // The last screen of register is the logo; it grows back into two plates first.
    if (still.dataset.cut === "done") await animated(still, "is-opening");
    await animated(still, "is-parting");
  }
  // A newer move has its own still, and `way` is about that one.
  if (still.isConnected) way = null;
  still.remove();
}

/** Adds a class and waits for the animations it starts, but not for the endless ones (a spinner in a button). */
async function animated(node: HTMLElement, name: string): Promise<void> {
  node.classList.add(name);
  const ending = node
    .getAnimations({ subtree: true })
    .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
  // `allSettled`: an animation is cancelled, not finished, when its still is removed early.
  await Promise.allSettled(ending.map((animation) => animation.finished));
}

function stillOf(live: HTMLElement): HTMLElement {
  const still = live.cloneNode(true) as HTMLElement;
  // What was typed or picked is not part of the markup.
  const fields = live.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select");
  still.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select").forEach((field, i) => {
    field.value = fields[i].value;
  });
  for (const node of [still, ...still.querySelectorAll("*")]) {
    for (const name of ["id", "name", "data-cy"]) node.removeAttribute(name);
  }
  // The keyboard may open or close meanwhile; the copy keeps the size it was taken at.
  still.style.setProperty("--cut-h", `${live.offsetHeight}px`);
  still.inert = true;
  still.setAttribute("aria-hidden", "true");
  return still;
}
