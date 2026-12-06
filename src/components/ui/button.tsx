import * as React from "react";
import { Slot as SlotPrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-150 ease-ios active:scale-[0.97] cursor-pointer disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive relative overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "bg-primary/90 text-primary-foreground backdrop-blur-md backdrop-saturate-150 shadow-[inset_0_1px_0_oklch(1_0_0/0.18),0_1px_2px_oklch(0_0_0/0.2)] hover:bg-primary",
        destructive:
          "bg-destructive/90 text-destructive-foreground backdrop-blur-md backdrop-saturate-150 hover:bg-destructive focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
        outline:
          "border border-input bg-card/70 backdrop-blur-md backdrop-saturate-150 shadow-xs hover:bg-accent/80 hover:text-accent-foreground dark:bg-foreground/[0.06] dark:hover:bg-foreground/[0.1] dark:hover:text-foreground",
        secondary:
          "bg-secondary/75 text-secondary-foreground backdrop-blur-md backdrop-saturate-150 hover:bg-secondary/90",
        ghost:
          "hover:bg-foreground/[0.06] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-5 py-2 has-[>svg]:px-4",
        sm: "h-9 rounded-lg gap-1.5 px-3.5 has-[>svg]:px-3",
        lg: "h-12 rounded-xl px-7 has-[>svg]:px-5",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

// ─── Ripple ───────────────────────────────────────────────────────────────────

interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

function useRipple() {
  const [ripples, setRipples] = React.useState<Ripple[]>([]);

  const addRipple = (e: React.MouseEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    const id = +new Date();

    setRipples((prev) => [...prev, { id, x, y, size }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 600);
  };

  return { ripples, addRipple };
}

// ─── Ripple color per variant ─────────────────────────────────────────────────

const rippleColor: Record<string, string> = {
  default: "bg-white/25",
  destructive: "bg-white/20",
  outline: "bg-foreground/10",
  secondary: "bg-foreground/10",
  ghost: "bg-foreground/10",
  link: "bg-transparent",
};

// ─── Component ────────────────────────────────────────────────────────────────

function Button({
  className,
  variant,
  size,
  asChild = false,
  onMouseDown,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? SlotPrimitive.Slot : "button";
  const { ripples, addRipple } = useRipple();
  const color = rippleColor[variant ?? "default"] ?? "bg-white/20";

  const handleMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    addRipple(e);
    onMouseDown?.(e);
  };

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      onMouseDown={handleMouseDown}
      {...props}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className={cn(
            "pointer-events-none absolute rounded-full animate-ripple",
            color,
          )}
          style={{
            left: r.x,
            top: r.y,
            width: r.size,
            height: r.size,
          }}
        />
      ))}
      {children}
    </Comp>
  );
}

export { Button, buttonVariants };
