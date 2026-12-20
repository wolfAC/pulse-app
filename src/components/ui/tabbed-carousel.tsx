"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TabbedCarouselProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  tabs: readonly { value: T; label: React.ReactNode }[];
  children: React.ReactNode;
  className?: string;
  /** Let the user swipe between panels. Turn off while the tab switcher is hidden (empty screens),
   * so panels are never reachable without a visible way to tell which one you are on. */
  swipeable?: boolean;
}

/**
 * Swipeable tab panels on native CSS scroll-snap. The browser scrolls and snaps the panels itself
 * (on the compositor, with nested horizontal strips and vertical scrolling handled natively), so
 * there is no JavaScript animation moving every panel's layer. A JS-driven carousel (Embla) did
 * that and made the Android WebView drop paint (text, cards, headings) for a few frames when
 * switching tabs.
 */
export function TabbedCarousel<T extends string>({
  value,
  onValueChange,
  tabs,
  children,
  className,
  swipeable = true,
}: TabbedCarouselProps<T>) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  // Set while we scroll to a tab the user picked, so the scroll events of that
  // animation are not mistaken for a swipe to the panels in between.
  const programmatic = React.useRef(false);
  const settleTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The panel index a swipe has just reported. The state change that follows must not scroll
  // again: the user's finger (and its momentum) is already moving the panels.
  const swipedTo = React.useRef<number | null>(null);

  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.value === value),
  );
  const indexRef = React.useRef(index);
  const tabsRef = React.useRef(tabs);
  const onValueChangeRef = React.useRef(onValueChange);
  React.useEffect(() => {
    indexRef.current = index;
    tabsRef.current = tabs;
    onValueChangeRef.current = onValueChange;
  });

  // When our scroll animation window ends, make sure the panel really is where it should be:
  // something else (focus or scroll-into-view of an element inside a panel, a layout change) can
  // interrupt a smooth scroll and leave the tab and the panel out of step.
  const settle = React.useCallback(() => {
    programmatic.current = false;
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const target = indexRef.current * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) > 2) el.scrollTo({ left: target, behavior: "instant" });
  }, []);

  // A touch takes over from any scroll we started.
  const onTouchStart = React.useCallback(() => {
    programmatic.current = false;
    clearTimeout(settleTimer.current);
  }, []);

  // State -> scroll position: bring the chosen panel into view.
  React.useEffect(() => {
    if (swipedTo.current === index) {
      swipedTo.current = null;
      return;
    }
    swipedTo.current = null;
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const target = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) < 1) return;
    programmatic.current = true;
    clearTimeout(settleTimer.current);
    // Always animate, however many panels away (Budgets -> Analytics sweeps three). Native smooth
    // scrolling runs on the compositor, so it does not drop paint the way a JS animation did.
    const panels = Math.abs(el.scrollLeft - target) / el.clientWidth;
    el.scrollTo({ left: target, behavior: "smooth" });
    settleTimer.current = setTimeout(settle, 500 + panels * 250);
  }, [index, settle]);

  // Scroll position -> state: a swipe picks the panel it is closest to, so the tab follows the
  // finger as soon as it passes halfway. The update is a transition, so the render it causes
  // never blocks the scrolling itself.
  const onScroll = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el || programmatic.current || el.clientWidth === 0) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    const tab = tabsRef.current[next];
    if (tab && next !== indexRef.current) {
      swipedTo.current = next;
      React.startTransition(() => onValueChangeRef.current(tab.value));
    }
  }, []);

  // Keep the current panel aligned when the width changes (desktop window resize).
  React.useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollLeft = indexRef.current * el.clientWidth;
    const observer = new ResizeObserver(() => {
      el.scrollLeft = indexRef.current * el.clientWidth;
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(settleTimer.current);
    };
  }, []);

  return (
    <div
      ref={scrollerRef}
      onScroll={onScroll}
      onTouchStart={onTouchStart}
      data-slot="tabbed-carousel"
      className={cn(
        "no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain",
        (!swipeable || tabs.length < 2) && "overflow-x-hidden",
        className,
      )}
    >
      {React.Children.map(children, (child) => (
        <div
          role="group"
          aria-roledescription="slide"
          data-slot="carousel-item"
          className="h-full min-w-0 shrink-0 grow-0 basis-full snap-start snap-always px-4 lg:px-6"
        >
          {child}
        </div>
      ))}
    </div>
  );
}
