import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SettingsSectionProps {
  icon: React.ElementType;
  title: string;
  description: string;
  children: React.ReactNode;
  className?: string;
  id?: string;
}

export function SettingsSection({
  icon: Icon,
  title,
  description,
  children,
  className,
  id,
}: SettingsSectionProps) {
  return (
    <Card className={cn("gap-2 py-4", className, id && `scroll-mt-20`)} id={id}>
      <CardHeader className="px-4 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="icon-tile size-8 rounded-lg text-primary-emphasis">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-[0.9375rem] tracking-tight">{title}</CardTitle>
            <CardDescription className="mt-1 text-xs">{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="divide-y divide-border px-4 sm:px-5 [&>*]:py-3 [&>*:last-child]:pb-0 [&>[data-slot=separator]]:hidden">
        {children}
      </CardContent>
    </Card>
  );
}

interface SettingsRowProps {
  label: string;
  hint?: string;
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
  controlId,
  children,
}: SettingsRowProps) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={controlId} className="text-sm font-medium">{label}</Label>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
