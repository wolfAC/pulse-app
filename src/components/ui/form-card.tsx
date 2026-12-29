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

/** The first field of a form: the answer to the question on the upper plate, in its size. */
function BigInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="big-input"
      className={cn(
        "-mt-1 mb-2 h-14 w-full min-w-0 shrink-0 bg-transparent text-[2.875rem] leading-tight font-bold tracking-[-0.055em] text-foreground caret-current outline-none placeholder:text-foreground/35 aria-invalid:text-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { FormCard, FormColumns, BigInput };
