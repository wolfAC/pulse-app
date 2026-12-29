"use client";

import { ChevronRight } from "lucide-react";
import { useId } from "react";

import { Label } from "@/components/ui/label";
import { Row } from "@/components/ui/plate-parts";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** A setting that opens something: the answer small at the right, a chevron after it. */
export function LinkRow({
  title,
  sub,
  value,
  onOpen,
  openCy,
  danger,
  ...props
}: Omit<React.ComponentProps<typeof Row>, "value" | "title"> & { title: React.ReactNode; value?: React.ReactNode; danger?: boolean }) {
  return (
    <Row
      title={<span className={cn(danger && "text-destructive")}>{title}</span>}
      sub={sub}
      onOpen={onOpen}
      openCy={openCy}
      value={
        onOpen || value !== undefined ? (
          <span className="flex items-center justify-end gap-2 text-[0.9375rem] font-medium tracking-normal text-muted-foreground">
            {value !== undefined && <span className="max-w-48 truncate">{value}</span>}
            {onOpen && <ChevronRight aria-hidden="true" className={cn("size-5 shrink-0", danger ? "text-destructive" : "text-foreground")} />}
          </span>
        ) : undefined
      }
      {...props}
    />
  );
}

export function SwitchRow({
  title,
  sub,
  checked,
  onCheckedChange,
  disabled,
  dataCy,
}: {
  title: string;
  sub?: React.ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  dataCy?: string;
}) {
  const id = useId();
  return (
    <Row
      title={<Label htmlFor={id} className="text-[1.0625rem] font-semibold">{title}</Label>}
      sub={sub}
      end={<Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} data-cy={dataCy} />}
    />
  );
}
