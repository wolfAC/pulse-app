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

  // True while the user is dragging or flinging the panels (a touch that has moved sideways, or a
  // horizontal wheel). Only then may a scroll change the tab: anything else that moves the scroller
  // (scroll-into-view of a button, focus returning from a sheet, a layout change) is not a swipe.
  const userMoving = React.useRef(false);
  const userTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alignTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Put the current panel back where it belongs.
  const realign = React.useCallback((behavior: ScrollBehavior = "instant") => {
    const el = scrollerRef.current;
    if (!el || programmatic.current || userMoving.current || el.clientWidth === 0) return;
    const target = indexRef.current * el.clientWidth;
    if (Math.abs(el.scrollLeft - target) > 2) el.scrollTo({ left: target, behavior });
  }, []);

  // When our scroll animation window ends, make sure the panel really is where it should be.
  const settle = React.useCallback(() => {
    programmatic.current = false;
    realign();
  }, [realign]);

  const startUser = React.useCallback(() => {
    userMoving.current = true;
    programmatic.current = false;
    clearTimeout(userTimer.current);
    clearTimeout(settleTimer.current);
    clearTimeout(alignTimer.current);
  }, []);
  // The user lets go: momentum and the snap to a panel still take a moment.
  const endUser = React.useCallback(
    (after = 500) => {
      clearTimeout(userTimer.current);
      userTimer.current = setTimeout(() => {
        userMoving.current = false;
        realign("smooth");
      }, after);
    },
    [realign],
  );

  // A touch counts as a swipe only once the finger has moved sideways, so a tap on a button inside
  // a panel never makes the carousel treat the scrolling that follows as a swipe.
  const touchStartX = React.useRef(0);
  const onTouchStart = React.useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? 0;
    programmatic.current = false;
    clearTimeout(settleTimer.current);
  }, []);
  const onTouchMove = React.useCallback(
    (e: React.TouchEvent) => {
      if (!userMoving.current && Math.abs((e.touches[0]?.clientX ?? 0) - touchStartX.current) > 8) startUser();
    },
    [startUser],
  );
  const onTouchEnd = React.useCallback(() => {
    if (userMoving.current) endUser();
  }, [endUser]);
  const onWheel = React.useCallback(
    (e: React.WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      startUser();
      endUser(400);
    },
    [startUser, endUser],
  );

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
    if (!userMoving.current) {
      // Not the user: leave it alone while something (scroll-into-view) is working, and put the
      // panel back once things have been quiet for a while.
      clearTimeout(alignTimer.current);
      alignTimer.current = setTimeout(() => realign(), 1500);
      return;
    }
    const next = Math.round(el.scrollLeft / el.clientWidth);
    const tab = tabsRef.current[next];
    if (tab && next !== indexRef.current) {
      swipedTo.current = next;
      React.startTransition(() => onValueChangeRef.current(tab.value));
    }
  }, [realign]);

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
      clearTimeout(userTimer.current);
      clearTimeout(alignTimer.current);
    };
  }, []);

  return (
    <div
      ref={scrollerRef}
      onScroll={onScroll}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      onWheel={onWheel}
      data-slot="tabbed-carousel"
      className={cn(
        "no-scrollbar pointer-coarse:snap-mandatory flex h-full snap-x overflow-x-auto overflow-y-hidden overscroll-x-contain",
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
