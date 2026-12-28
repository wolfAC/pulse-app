"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

import { cutAway, cutEntrance } from "@/lib/cut-transition";
import { cn } from "@/lib/utils";

/** `cover` is the logo's own pair: navy in the light theme, pale in the dark one. */
export type CutTone = "cover" | "navy" | "blue" | "pale";

interface CutLine {
  /** How much of the line is drawn, 0 to 1. */
  at: number;
  /** Where it runs on from when the screen appears. Without it the line only follows `at`. */
  from?: number;
}

interface CutScreenProps {
  /** Picks the screen's proportions in app/globals.css ("Cut screens"). */
  screen: "welcome" | "login" | "name" | "email" | "pin" | "income" | "savings" | "goals" | "done";
  tones: readonly [upper: CutTone, lower: CutTone];
  upper?: ReactNode;
  lower?: ReactNode;
  /** Sits over both plates. */
  children?: ReactNode;
  line?: CutLine;
  /** Plays the wrong-PIN shake each time it turns true. */
  wrong?: boolean;
  /** Share of the income that is saved, which moves the cut on the savings screen. */
  share?: number;
}

/**
 * A full-screen page made of two plates that meet along the logo's Z. Welcome, login and every question of
 * register are one of these; give each its own `key`, and call `cutAway()` before leaving one.
 */
export function CutScreen({ screen, tones, upper, lower, children, line, wrong = false, share }: CutScreenProps) {
  const root = useRef<HTMLDivElement>(null);
  const plates = useRef<HTMLDivElement>(null);
  const [enter] = useState(cutEntrance);

  useKeyboardFit(root);
  useSystemBars(root, screen);

  useEffect(() => {
    if (!wrong) return;
    const shift = (way: number) => [0, 13, -9, 9, -5, 3, 0].map((x) => ({ transform: `translateX(${x * way}px)` }));
    [...(plates.current?.children ?? [])].forEach((plate, i) =>
      plate.animate(shift(i ? -1 : 1), { duration: 420, easing: "ease-in-out" }),
    );
  }, [wrong]);

  return (
    <div
      ref={root}
      className="cut"
      data-cut={screen}
      data-enter={enter}
      data-wrong={wrong || undefined}
      style={{ "--share": share } as CSSProperties}
    >
      <div ref={plates} className="cut-plates absolute inset-0">
        <div className={cn("cut-plate cut-top", `cut-${tones[0]}`)}>
          <div>{upper}</div>
        </div>
        <div className={cn("cut-plate cut-bottom", `cut-${tones[1]}`)}>
          <div>{lower}</div>
        </div>
      </div>
      {line && (
        <div
          aria-hidden="true"
          className="cut-line"
          data-run={line.from !== undefined || undefined}
          style={{ "--cut-p": line.at, "--cut-from": line.from } as CSSProperties}
        />
      )}
      {children}
    </div>
  );
}

/** iOS lays the keyboard over the page instead of shrinking it: fit the screen into what is left. */
function useKeyboardFit(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    const node = root.current;
    if (!view || !node) return;
    const fit = () => {
      // Zooming in also makes the visible part smaller.
      const covered = view.scale < 1.01 && window.innerHeight - view.height > 80;
      node.style.setProperty("--cut-h", covered ? `${view.height}px` : "");
      node.style.top = covered ? `${view.offsetTop}px` : "";
    };
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [root]);
}

/**
 * The phone draws its clock and navigation icons over the plates, whose colours don't follow the theme the way
 * the rest of the app does. Marks on <html> how light each end of the screen is (read by
 * src/lib/desktop/system-bars.ts) and gives browsers the upper plate's colour for their own bar.
 */
function useSystemBars(root: React.RefObject<HTMLDivElement | null>, screen: string) {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const { dataset } = document.documentElement;
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = metas.map((meta) => meta.content);
    const sync = () => {
      const node = root.current;
      if (!node) return;
      // The last screen is a logo on the bare background.
      const [top, bottom] = [".cut-top", ".cut-bottom"].map((plate) => {
        const edge = screen === "done" ? node : node.querySelector(plate);
        return edge ? getComputedStyle(edge).backgroundColor : "";
      });
      dataset.barTop = isLight(top) ? "light" : "dark";
      dataset.barBottom = isLight(bottom) ? "light" : "dark";
      metas.forEach((meta) => {
        meta.content = top;
      });
    };
    sync();
    // Once more when a change of theme has reached the page.
    const frame = requestAnimationFrame(sync);
    return () => {
      cancelAnimationFrame(frame);
      delete dataset.barTop;
      delete dataset.barBottom;
      metas.forEach((meta, i) => {
        meta.content = before[i];
      });
    };
  }, [root, screen, resolvedTheme]);
}

function isLight(colour: string): boolean {
  const [r = 0, g = 0, b = 0] = (colour.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}

interface CutTitleProps extends ComponentProps<"h1"> {
  /** Stands above it, for example the logo. */
  above?: ReactNode;
  /** Type size in layout pixels, for a title that needs something other than the usual 46 and 96. */
  size?: { phone: number; wide: number };
}

/**
 * The big line that ends on the cut. `autoFocus` moves the keyboard and screen readers to it, for a screen that
 * has no field to start in.
 */
export function CutTitle({ above, size, autoFocus, ...props }: CutTitleProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (autoFocus) title.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  return (
    <div className="cut-rise absolute inset-x-28 bottom-[calc(100%-var(--u1)+(--spacing(22)))] wide:inset-x-72 wide:bottom-[calc(100%-var(--u1)+(--spacing(34)))]">
      {above}
      <h1
        ref={title}
        tabIndex={autoFocus ? -1 : undefined}
        style={size && ({ "--size": size.phone, "--size-wide": size.wide } as CSSProperties)}
        className="text-[length:--spacing(var(--size,46))] leading-[1.02] font-bold tracking-[-0.045em] text-balance outline-none wide:text-[length:--spacing(var(--size-wide,96))]"
        {...props}
      />
    </div>
  );
}

/** The small text beside the diagonal. An `error` takes its place and is read out. */
export function CutHint({
  id,
  error,
  errorCy,
  lead,
  children,
}: {
  id?: string;
  error?: string | null;
  errorCy?: string;
  /** Room above the first line on phones, for a hint short enough to sit lower, where the diagonal leaves more width. */
  lead?: number;
  children?: ReactNode;
}) {
  return (
    <div
      className="cut-hint cut-rise text-[max(13px,--spacing(15))] leading-[1.28] font-medium [--i:1] wide:text-[max(14px,--spacing(22))]"
      style={{ "--lead": lead } as CSSProperties}
    >
      {error ? (
        <span id={id} role="alert" data-cy={errorCy}>
          {error}
        </span>
      ) : (
        <span id={id}>{children}</span>
      )}
    </div>
  );
}

/** Back, in the lower plate's own corner of the cut. */
export function CutBack(props: ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label="Back"
      className="cut-rise absolute top-(--l1) left-16 flex h-(--cut-d) w-68 items-center pl-6 outline-offset-[-6px] focus-visible:outline-2 focus-visible:outline-current wide:left-60 wide:w-100 wide:pl-12"
      {...props}
    >
      <ArrowLeft className="size-21 wide:size-32" strokeWidth={2.4} aria-hidden="true" />
    </button>
  );
}

/** Lower plate of a screen that asks for a choice: a sentence, then the main action above a quieter one. */
export function CutChoice({ text, error, children }: { text: string; error?: string | null; children: ReactNode }) {
  return (
    <>
      <p className="cut-rise absolute inset-x-28 top-[calc(var(--l2)+(--spacing(22)))] text-[max(15px,--spacing(18))] leading-[1.4] font-medium [--i:1] wide:right-auto wide:left-72 wide:w-620 wide:text-[max(15px,--spacing(25))]">
        {text}
      </p>
      <div className="cut-rise absolute inset-x-28 bottom-[max(--spacing(26),env(safe-area-inset-bottom)+4px)] grid gap-6 [--i:2] wide:right-72 wide:left-auto wide:bottom-54 wide:w-400">
        {error && (
          <p role="alert" className="pb-6 text-[max(13px,--spacing(14))] leading-[1.35] font-medium">
            {error}
          </p>
        )}
        {children}
      </div>
    </>
  );
}

const BUTTON =
  "group flex w-full text-left text-[max(16px,--spacing(19))] font-bold tracking-[-0.02em] outline-offset-3 [--bh:max(48px,--spacing(64))] focus-visible:outline-2 focus-visible:outline-current";

export function CutSpinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("size-20 animate-spin rounded-full border-2 border-current border-t-transparent", className)}
    />
  );
}

/** A button's two halves, cut like the logo. They stand apart until it is `ready`. */
function ButtonFace({ children, icon, ready = true }: { children: ReactNode; icon?: ReactNode; ready?: boolean }) {
  return (
    <>
      <span
        className={cn(
          "cut-left flex flex-1 items-center bg-(--fill) pl-22 text-(--on)",
          ready ? "group-active:translate-x-6" : "-translate-x-10 opacity-55",
        )}
      >
        {children}
      </span>
      <span
        className={cn(
          "cut-right flex shrink-0 items-center justify-end bg-(--fill) pr-24 text-(--on)",
          ready ? "group-active:-translate-x-3" : "translate-x-10 opacity-55",
        )}
      >
        {icon ?? <ArrowRight className="size-20" strokeWidth={2.4} aria-hidden="true" />}
      </span>
    </>
  );
}

interface CutButtonProps extends ComponentProps<"button"> {
  /** Takes the arrow's place in the second half. */
  icon?: ReactNode;
  /** Not `disabled`: pressing it early says what is missing. */
  ready?: boolean;
}

export function CutButton({ icon, ready = true, className, children, ...props }: CutButtonProps) {
  return (
    <button
      type="button"
      // Keeps the focus, and with it the phone's keyboard, in the field that is being filled in.
      onMouseDown={(event) => event.preventDefault()}
      className={cn(BUTTON, className)}
      {...props}
    >
      <ButtonFace icon={icon} ready={ready}>
        {children}
      </ButtonFace>
    </button>
  );
}

/** A link to another cut screen that looks like a button. */
export function CutButtonLink({ className, children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link onNavigate={() => cutAway()} className={cn(BUTTON, className)} {...props}>
      <ButtonFace>{children}</ButtonFace>
    </Link>
  );
}

/** Look of the quieter actions: text only, with a full-size touch area. */
export const CUT_TEXT_ACTION =
  "flex min-h-[max(44px,--spacing(48))] items-center justify-center gap-10 text-[max(15px,--spacing(16))] font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-current wide:text-[max(15px,--spacing(19))]";

/** A quieter link to another cut screen. */
export function CutTextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link onNavigate={() => cutAway()} className={cn(CUT_TEXT_ACTION, className)} {...props} />;
}
