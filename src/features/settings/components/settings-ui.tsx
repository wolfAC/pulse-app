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
    <Card className={cn(className, id && `scroll-mt-20`)} id={id}>
      <CardHeader>
        <div className="flex items-center gap-3">
          <Icon className="h-5 w-5 text-muted-foreground" />
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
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
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <Label htmlFor={controlId}>{label}</Label>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
