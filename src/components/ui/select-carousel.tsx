"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Carousel, CarouselContent, CarouselItem } from "./carousel";

interface SelectCarouselOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

interface SelectCarouselProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: readonly SelectCarouselOption<T>[];
  className?: string;
}

export function SelectCarousel<T extends string>({
  value,
  onValueChange,
  options,
  className,
}: SelectCarouselProps<T>) {
  return (
    <Carousel
      opts={{ dragFree: true, loop: false, containScroll: "keepSnaps" }}
      className={cn("w-full min-w-0", className)}
    >
      <CarouselContent className="ml-0 gap-1">
        {options.map((option) => (
          <CarouselItem key={String(option.value)} className="pl-0 basis-auto">
            <button
              type="button"
              onClick={() => onValueChange(option.value)}
              className={cn(
                "h-7 px-3 text-xs rounded-full whitespace-nowrap transition-all",
                value === option.value
                  ? "bg-primary/20 text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
              )}
            >
              {option.label}
            </button>
          </CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
