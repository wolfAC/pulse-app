"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The marker behind the picked one of several choices: it slides to the next instead of jumping. Stands last in a
 * `relative isolate` list whose picked child has data-state "active" or "checked"; until it is in place that child shows
 * its own colour (see [data-glide] in plates.css).
 */
export function Glider({ value, straight, className }: { value: string | undefined; /** Straight at the left wherever it stands, for a row of tabs. */ straight?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const marker = ref.current;
    const list = marker?.parentElement;
    if (!marker || !list) return;
    const place = () => {
      const items = [...list.querySelectorAll<HTMLElement>(":scope > [data-state]")];
      const picked = items.findIndex((i) => i.dataset.state === "active" || i.dataset.state === "checked");
      if (picked < 0 || !items[picked].offsetWidth) {
        delete list.dataset.glide;
        return;
      }
      marker.style.left = `${items[picked].offsetLeft}px`;
      marker.style.width = `${items[picked].offsetWidth}px`;
      marker.dataset.at = straight || picked === 0 ? "first" : picked === items.length - 1 ? "last" : "middle";
      if (list.dataset.glide === undefined) {
        // The first place is taken at once, only later ones are reached by sliding.
        marker.style.transition = "none";
        list.dataset.glide = "";
        void marker.offsetWidth;
        marker.style.transition = "";
      }
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(list);
    return () => observer.disconnect();
  }, [value, straight]);

  return <span ref={ref} aria-hidden="true" className={className ? `glider ${className}` : "glider"} />;
}
