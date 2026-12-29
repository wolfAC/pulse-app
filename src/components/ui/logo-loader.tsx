import { LOGO_LOWER, LOGO_UPPER } from "@/components/ui/zenso-logo";
import { cn } from "@/lib/utils";

/** Loading: the two halves of the logo slide apart along the cut and lock again. Size it with `size-*`. */
export function LogoLoader({ className }: { className?: string }) {
  return (
    <svg viewBox="15 15 90 90" role="status" aria-label="Loading" data-cy="logo-loader" className={cn("size-20 shrink-0 overflow-visible", className)}>
      <path d={LOGO_UPPER} fill="var(--brand-glyph, #0b1736)" className="logo-loader-half" />
      <path d={LOGO_LOWER} fill="var(--brand-accent, #5468ff)" className="logo-loader-half [--way:1]" />
    </svg>
  );
}
