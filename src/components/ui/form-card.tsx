import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A group of fields in an add or edit pop-up. Each `div` with a Label and one control becomes a row by itself: label at
 * the left, answer at the right (plates.css). `data-slot="plain"` on that div leaves it as it is.
 */
function FormCard({ title, className, children, ...props }: React.ComponentProps<"section"> & { title?: string }) {
  return (
    <section data-slot="form-card" aria-label={title} className={cn("flex flex-col", className)} {...props}>
      {children}
    </section>
  );
}

function FormColumns({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="form-columns" className={cn("flex flex-col", className)} {...props} />;
}

/** A long answer gets smaller so all of it shows, down to a little over half the size. */
function fitInput(input: HTMLInputElement | null) {
  if (!input) return;
  input.style.fontSize = "";
  if (input.scrollWidth <= input.clientWidth) return;
  const size = parseFloat(getComputedStyle(input).fontSize);
  input.style.fontSize = `${Math.max(size * 0.55, Math.floor((size * input.clientWidth) / input.scrollWidth) - 1)}px`;
}

/** The first field of a form: the answer to the question on the upper plate, in its size. */
function BigInput({ className, ref, onInput, ...props }: React.ComponentProps<"input">) {
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => input.current as HTMLInputElement);
  React.useLayoutEffect(() => fitInput(input.current));
  return (
    <input
      ref={input}
      onInput={(e) => {
        fitInput(e.currentTarget);
        onInput?.(e);
      }}
      data-slot="big-input"
      className={cn(
        "-mt-1 mb-2 h-14 not-first:mt-2 w-full min-w-0 shrink-0 bg-transparent text-[min(2.875rem,12vw)] leading-tight font-bold tracking-[-0.055em] text-foreground caret-current outline-none placeholder:text-foreground/35 aria-invalid:text-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { FormCard, FormColumns, BigInput };
