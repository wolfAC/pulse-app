"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "./carousel";

interface TabbedCarouselProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  tabs: readonly { value: T; label: React.ReactNode }[];
  children: React.ReactNode;
  className?: string;
}

export function TabbedCarousel<T extends string>({
  value,
  onValueChange,
  tabs,
  children,
  className,
}: TabbedCarouselProps<T>) {
  const [api, setApi] = React.useState<CarouselApi>();

  // Reinit Embla when slide count changes so it discovers added/removed slides
  React.useEffect(() => {
    if (!api) return;
    api.reInit();
  }, [api, tabs.length]);

  // Sync React state -> Carousel
  React.useEffect(() => {
    if (!api) return;
    const index = tabs.findIndex((tab) => tab.value === value);
    if (index !== -1 && api.selectedScrollSnap() !== index) {
      api.scrollTo(index);
    }
  }, [value, api, tabs]);

  // Sync Carousel -> React state
  React.useEffect(() => {
    if (!api) return;

    const onSelect = () => {
      const selectedIndex = api.selectedScrollSnap();
      const tabValue = tabs[selectedIndex]?.value;
      if (tabValue) {
        onValueChange(tabValue);
      }
    };

    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api, tabs, onValueChange]);

  return (
    <Carousel
      setApi={setApi}
      opts={{
        loop: false,
        dragFree: false,
        watchDrag: tabs.length > 1,
      }}
      className={cn("h-full", className)}
    >
      <CarouselContent className="ml-0 h-full" containerClassName="h-full">
        {React.Children.map(children, (child) => (
          <CarouselItem className="px-4 lg:px-6 h-full">{child}</CarouselItem>
        ))}
      </CarouselContent>
    </Carousel>
  );
}
