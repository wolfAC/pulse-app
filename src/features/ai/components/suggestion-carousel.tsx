"use client";

import { ArrowUpRight, MessageCircle, Plus } from "lucide-react";
import { useEffect, useState } from "react";

import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

/** How long each slide stays before the carousel moves on. */
const AUTOPLAY_MS = 6000;

interface SuggestionCarouselProps {
  /** Questions to ask; tapping one sends it. */
  asks: string[];
  /** Things to create by chat; tapping one fills the box so it can be edited first. */
  creates: string[];
  onAsk: (question: string) => void;
  onCreate: (hint: string) => void;
  className?: string;
}

/**
 * Two slides, "Try asking" and "Create by chat", that loop on their own. It pauses while the pointer
 * or keyboard focus is on it, never moves on its own for people who prefer reduced motion, and the two
 * labelled tabs below switch slides by hand. Swiping works too.
 */
export function SuggestionCarousel({ asks, creates, onAsk, onCreate, className }: SuggestionCarouselProps) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  // Loops by itself, except while it is being used. Tests drive the page and need it to stay put.
  const isTest = typeof window !== "undefined" && "Cypress" in window;
  useEffect(() => {
    if (!api || paused || reducedMotion || isTest) return;
    const id = window.setInterval(() => api.scrollNext(), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [api, paused, reducedMotion, isTest, index]);

  const slides = [
    { label: "Try asking", icon: MessageCircle },
    { label: "Create by chat", icon: Plus },
  ];
  const autoplay = !paused && !reducedMotion && !isTest;
  const rowClass =
    "group flex min-h-11 w-full items-center sm:min-h-12 gap-3 rounded-2xl border bg-card px-4 py-2 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none";

  return (
    <div
      className={cn("w-full space-y-3", className)}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* One segmented control: it says which slide this is, switches by hand, and the line under the
          active tab shows how long until the next one */}
      <div role="tablist" aria-label="Suggestions" className="grid grid-cols-2 gap-1 rounded-full bg-foreground/6 p-1">
        {slides.map(({ label, icon: Icon }, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={index === i}
            onClick={() => api?.scrollTo(i)}
            className={cn(
              "relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
              index === i ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className={cn("size-4", index === i && "text-primary-emphasis")} aria-hidden="true" />
            {label}
            {index === i && (
              <span
                key={`${index}-${reducedMotion}`}
                aria-hidden="true"
                className="absolute inset-x-5 bottom-0 h-0.5 origin-left rounded-full bg-primary/60 motion-reduce:hidden"
                style={{
                  animation: `carousel-progress ${AUTOPLAY_MS}ms linear forwards`,
                  animationPlayState: autoplay ? "running" : "paused",
                }}
              />
            )}
          </button>
        ))}
      </div>

      <Carousel setApi={setApi} opts={{ loop: true }} aria-label="Suggestions">
        <CarouselContent className="-ml-3">
          <CarouselItem className="pl-3">
            <ul className="grid gap-2 sm:grid-cols-2">
              {asks.map((prompt) => (
                <li key={prompt}>
                  <button type="button" className={rowClass} data-cy="assistant-suggestion" onClick={() => onAsk(prompt)}>
                    <span className="flex-1">{prompt}</span>
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary-emphasis" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </CarouselItem>
          <CarouselItem className="pl-3">
            <ul className="grid gap-2 sm:grid-cols-2">
              {creates.map((hint) => (
                <li key={hint}>
                  <button type="button" className={rowClass} data-cy="assistant-create-hint" onClick={() => onCreate(hint)}>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary-emphasis" aria-hidden="true">
                      <Plus className="size-4" />
                    </span>
                    <span className="flex-1">{hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </CarouselItem>
        </CarouselContent>
      </Carousel>
    </div>
  );
}
