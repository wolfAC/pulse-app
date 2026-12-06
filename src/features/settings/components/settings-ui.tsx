import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  title: string;
  /** Read by assistive tech only; the visual design keeps just the title. */
  description?: string;
  /** Kept so existing call sites compile; the minimal design shows no icon. */
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
  id?: string;
}

/**
 * One quiet group: a small-caps heading above a single card whose rows are
 * separated by hairlines. Every settings section uses this, so they all look
 * the same.
 */
export function SettingsSection({
  title,
  description,
  children,
  className,
  id,
}: SettingsSectionProps) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn("space-y-2", id && "scroll-mt-20")}
    >
      <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h2>
      {description && <p className="sr-only">{description}</p>}
      <Card className={cn("gap-0 py-0", className)}>
        <div className="divide-y divide-border px-4 sm:px-5 [&>*]:py-3.5 [&>[data-slot=separator]]:hidden">
          {children}
        </div>
      </Card>
    </section>
  );
}

interface SettingsRowProps {
  label: string;
  hint?: string;
  /** Show the hint in the error colour (e.g. a validation message). */
  hintTone?: "default" | "error";
  /**
   * Id of the control rendered in `children` (e.g. a `Switch`). When provided,
   * it is wired to the row's `Label` via `htmlFor` so the control has a
   * programmatically associated accessible name. The caller must pass the
   * same id to its control's `id` prop.
   */
  controlId?: string;
  children: React.ReactNode;
}

export function SettingsRow({
  label,
  hint,
  hintTone = "default",
  controlId,
  children,
}: SettingsRowProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={controlId} className="text-sm font-medium">{label}</Label>
        {hint && (
          <p
            className={cn(
              "mt-0.5 truncate text-xs",
              hintTone === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {hint}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}
