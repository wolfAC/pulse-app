import { cn } from "@/lib/utils";

/**
 * Wraps an InputOTP so an empty, unfocused PIN field reads exactly like the
 * other placeholder-labelled inputs ("6-digit PIN"). Focusing or typing swaps
 * in the six boxes. The placeholder box reuses the Input's own classes (border,
 * fill, padding, text size), so it matches it in every theme and on glass.
 * It is decorative: give the InputOTP its own accessible label (e.g. an
 * sr-only <Label>).
 */
export function PinField({
  hasValue,
  invalid,
  placeholder = "6-digit PIN",
  className,
  children,
}: {
  hasValue: boolean;
  invalid?: boolean;
  placeholder?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("group/pin relative w-full", className)}>
      {!hasValue && (
        <div
          aria-hidden="true"
          className={cn(
            // Same look as <Input>: border-input, bg-card, dark tint, px-4, text-base/md:text-sm
            "pointer-events-none flex h-12 w-full items-center rounded-xl border bg-card px-4 text-base text-muted-foreground group-focus-within/pin:invisible dark:bg-foreground/[0.04] md:text-sm",
            invalid ? "border-destructive" : "border-input",
          )}
        >
          {placeholder}
        </div>
      )}
      {/* While empty and unfocused the boxes stay in place but invisible, so
          taps still reach the input; they appear as soon as it has focus. */}
      <div
        className={cn(
          !hasValue &&
            "absolute inset-0 opacity-0 group-focus-within/pin:opacity-100",
        )}
      >
        {children}
      </div>
    </div>
  );
}
