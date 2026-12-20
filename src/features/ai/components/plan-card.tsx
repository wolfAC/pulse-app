"use client";

import { Check, ClipboardList, Lock, Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CHAT_CARD_FIELDS } from "./chat-card-fields";
import { Label } from "@/components/ui/label";

import type { PlanStatus } from "../hooks/use-assistant-chat";
import type { Args, FieldSpec } from "../creation/types";

interface PlanCardProps {
  id: string;
  /** Singular noun for labels: "goal". */
  noun: string;
  /** What to ask for and show: one input per field. */
  fields: readonly FieldSpec[];
  /** True when the plan has steps the user can edit. */
  planned: boolean;
  /** Why it can't be saved yet, shown under the fields; Save is disabled while there is one. */
  problem?: string;
  args: Args;
  items: string[];
  status: PlanStatus;
  error?: string;
  /** True when the on-device model read the message or suggested the steps. */
  modelUsed: boolean;
  /** One line shown once the plan is saved or cancelled. */
  summary: string;
  onChange: (change: { args?: Args; items?: string[] }) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Presentational: shows the plan the assistant put together and lets the user edit it. It never saves by itself. */
export function PlanCard({ id, noun, fields, planned, problem, args, items, status, error, modelUsed, summary, onChange, onConfirm, onCancel }: PlanCardProps) {
  if (status === "saved" || status === "cancelled") {
    const saved = status === "saved";
    return (
      <p className="flex items-start gap-2 text-xs text-muted-foreground" data-cy="plan-result" data-cy-status={status}>
        {saved ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" /> : <X className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />}
        <span>
          {saved ? "Saved: " : "Cancelled: "}
          {summary}
        </span>
      </p>
    );
  }
  const busy = status === "saving";
  const set = (key: string, value: string) => onChange({ args: { ...args, [key]: value || undefined } });
  const setItem = (i: number, value: string) => onChange({ items: items.map((it, n) => (n === i ? value : it)) });

  return (
    <div role="group" aria-label={`New ${noun}`} className={cn("w-full space-y-3 rounded-2xl border bg-card p-3.5 text-card-foreground shadow-sm sm:p-4", CHAT_CARD_FIELDS)} data-cy="plan-card">
      <div className="flex items-center gap-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
          <ClipboardList className="size-3.5" />
        </span>
        <p className="text-sm font-semibold capitalize leading-tight">New {noun}</p>
        <span className="ml-auto rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Draft</span>
      </div>
      {/* Two columns at every size: short fields (dose + unit, date + time) share a row, long ones take both */}
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-2.5">
        {fields.map((f) => (
          <FieldInput key={f.key} id={id} field={f} value={args[f.key] ?? ""} busy={busy} onChange={(v) => set(f.key, v)} />
        ))}
      </div>

      {planned && (
      <div className="space-y-2">
        <Label>Plan</Label>
        <ol className="space-y-2" data-cy="plan-items">
          {items.map((item, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{i + 1}</span>
              <Input
                aria-label={`Step ${i + 1}`}
                data-cy="plan-item"
                className="h-11 min-w-0 flex-1 text-base sm:text-sm"
                value={item}
                maxLength={80}
                disabled={busy}
                onChange={(e) => setItem(i, e.target.value)}
              />
              <Button type="button" size="icon" variant="ghost" className="size-11 shrink-0" aria-label={`Remove step ${i + 1}`} data-cy="plan-item-remove" disabled={busy} onClick={() => onChange({ items: items.filter((_, n) => n !== i) })}>
                <X className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
        {items.length < 8 && (
          <Button type="button" size="sm" variant="ghost" className="h-11" data-cy="plan-item-add" disabled={busy} onClick={() => onChange({ items: [...items, ""] })}>
            <Plus className="mr-1 size-4" aria-hidden="true" />
            Add a step
          </Button>
        )}
        <p className="text-xs text-muted-foreground" data-cy="plan-steps-source">
          {modelUsed ? "Steps suggested by the on-device model. Code checked them." : "Steps made from a simple template."}
        </p>
      </div>
      )}
      {!planned && modelUsed && (
        <p className="text-xs text-muted-foreground" data-cy="plan-steps-source">
          Read by the on-device model. Code checked every value.
        </p>
      )}
      {problem && !error && (
        <p className="text-xs text-muted-foreground" data-cy="plan-problem">
          {problem}
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive" data-cy="plan-error">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="h-11 md:h-10" data-cy="plan-confirm" disabled={busy || !!problem} onClick={onConfirm}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="outline" className="h-11 md:h-10" data-cy="plan-cancel" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3 shrink-0" aria-hidden="true" />
        Nothing is saved until you confirm.
      </p>
    </div>
  );
}

const label = (v: string) => v.replace(/_/g, " ");

function FieldInput({ id, field, value, busy, onChange }: { id: string; field: FieldSpec; value: string; busy: boolean; onChange: (value: string) => void }) {
  const inputId = `${id}-${field.key}`;
  if (typeof field.kind === "object") {
    const options = field.kind.enum;
    return (
      <div className="col-span-2 space-y-1">
        <Label id={`${inputId}-label`}>{field.label}</Label>
        <div role="group" aria-labelledby={`${inputId}-label`} className="flex flex-wrap gap-2">
          {options.map((o) => (
            <Button
              key={o}
              type="button"
              variant={value === o ? "default" : "outline"}
              aria-pressed={value === o}
              data-cy={`plan-field-${field.key}-${o}`}
              disabled={busy}
              onClick={() => onChange(value === o && !field.required ? "" : o)}
              className="h-11 px-3.5 capitalize md:h-10"
            >
              {label(o)}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  const type = field.kind === "date" ? "date" : field.kind === "month" ? "month" : field.kind === "time" ? "time" : field.kind === "number" ? "number" : "text";
  return (
    <div className={field.kind === "text" && !field.short ? "col-span-2 space-y-1" : "space-y-1"}>
      <Label htmlFor={inputId}>
        {field.label}
        {field.unit ? <span className="text-muted-foreground"> ({field.unit})</span> : null}
      </Label>
      <Input
        id={inputId}
        type={type}
        inputMode={field.kind === "number" ? "decimal" : undefined}
        min={field.kind === "number" ? 0 : undefined}
        step={field.kind === "number" ? "any" : undefined}
        maxLength={field.kind === "text" ? 100 : undefined}
        data-cy={`plan-field-${field.key}`}
        className="h-11 text-base sm:text-sm"
        value={value}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
