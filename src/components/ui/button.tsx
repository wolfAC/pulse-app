import * as React from "react";
import { Slot as SlotPrimitive } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-base font-semibold tracking-[-0.01em] whitespace-nowrap outline-none transition-[color,background-color,opacity,transform] duration-200 active:scale-98 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [--bf:var(--primary)] hover:bg-primary/90",
        destructive: "bg-[#c2410c] text-white [--bf:#c2410c] hover:bg-[#c2410c]/90",
        outline: "bg-tint text-foreground [--bf:var(--tint)] hover:bg-foreground/12",
        secondary: "bg-tint text-foreground [--bf:var(--tint)] hover:bg-foreground/12",
        ghost: "text-foreground hover:bg-foreground/8",
        link: "text-primary-emphasis underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 [--bh:2.75rem]",
        sm: "h-9 gap-1.5 px-3 text-[0.9375rem] [--bh:2.25rem]",
        lg: "h-14.5 px-5 text-[1.0625rem] [--bh:3.625rem]",
        icon: "size-11",
        "icon-sm": "size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/** The two halves of a cut button, for elements that cannot be a Button. */
function CutFace({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <span className="cut-l">{children}</span>
      <span className="cut-r">{icon}</span>
    </>
  );
}
/** Goes with CutFace: the halves bring the colour, the box around them none. */
const CUT_BUTTON = "gap-0 bg-transparent px-0 hover:bg-transparent active:scale-100";

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Cuts the button in two and puts this in the second half. For the main action of a page or pop-up; not with `asChild`. */
    icon?: React.ReactNode;
  };

function Button({ className, variant, size, asChild = false, icon, children, ...props }: ButtonProps) {
  // `asChild` hands its look to exactly one element. With anything else the Slot throws and takes the whole page down, so
  // the button stays a button and says so in the console.
  const child = asChild && React.Children.count(children) === 1 && !!children && typeof children === "object" && !Array.isArray(children);
  if (asChild && !child) console.error("Button asChild needs exactly one element inside, got:", children);
  const Comp = child ? SlotPrimitive.Slot : "button";
  const cut = !!icon && !asChild;
  return (
    <Comp
      data-slot="button"
      data-face={cut ? "cut" : undefined}
      className={cn(buttonVariants({ variant, size }), cut && CUT_BUTTON, className)}
      {...props}
    >
      {cut ? <CutFace icon={icon}>{children}</CutFace> : children}
    </Comp>
  );
}

export { Button, buttonVariants, CutFace, CUT_BUTTON };
