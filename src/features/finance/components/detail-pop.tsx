"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { cn } from "@/lib/utils";

export interface Fact {
  label: string;
  value: ReactNode;
  cy?: string;
  bad?: boolean;
}

export interface PopAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  cy: string;
  disabled?: boolean;
  danger?: boolean;
}

/** One row of a list, opened: its figure, its facts and what can be done with it. */
export function DetailPop({ title, amount, when, facts, actions, onClose, cy, children }: {
  title: string;
  amount: string;
  when?: ReactNode;
  facts: (Fact | false | null | undefined)[];
  actions: (PopAction | false | null | undefined)[];
  onClose: () => void;
  cy: string;
  children?: ReactNode;
}) {
  return (
    <ResponsiveDialog open onOpenChange={(open) => !open && onClose()}>
      <ResponsiveDialogContent data-cy={cy}>
        <ResponsiveDialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Details of {title}</DialogDescription>
        </ResponsiveDialogHeader>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-6">
          <p className="text-[3.25rem] leading-none font-bold tracking-[-0.055em] wrap-break-word tabular-nums">{amount}</p>
          {when && <p className="mt-2 text-[0.9375rem] text-muted-foreground">{when}</p>}
          <dl className="mt-4">
            {facts.map((f) => f && (
              <div key={f.label} className="flex min-h-13 items-center justify-between gap-4 border-b border-border py-2.5">
                <dt className="text-[1.0625rem] font-semibold">{f.label}</dt>
                <dd className={cn("min-w-0 text-right wrap-break-word tabular-nums", f.bad && "text-destructive")} data-cy={f.cy}>{f.value}</dd>
              </div>
            ))}
          </dl>
          {children}
          <div className="mt-4 grid grid-cols-3 gap-1.5">
            {actions.map((a) => a && (
              <button
                key={a.cy}
                type="button"
                onClick={a.onClick}
                disabled={a.disabled}
                data-cy={a.cy}
                className={cn("flex min-h-17 cursor-pointer flex-col items-center justify-center gap-1.5 bg-tint px-1 py-2 text-center text-[0.9375rem] leading-tight font-semibold outline-none focus-visible:underline disabled:opacity-50", a.danger && "text-destructive")}
              >
                <a.icon aria-hidden="true" className="size-5" />
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

export function ConfirmDelete({ name, description, cy, onConfirm, onClose }: {
  name: string;
  description: string;
  cy: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction tone="danger" data-cy={cy} onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
