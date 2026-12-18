"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import type { Transaction } from "@/db/types";
import type { LinkCandidate } from "../utils/loan-link";
import { formatMoney } from "../utils/money";

/** Anything payments can be linked to: a loan, or a person you owe or are owed by. */
export interface LinkSubject {
  id: string;
  title: string;
}

export interface LinkPaymentsDialogProps<S extends LinkSubject> {
  /** What the payments are linked to; the dialog is closed when this is null. */
  subject: S | null;
  candidates: LinkCandidate<Transaction>[];
  isLoading: boolean;
  currency: string;
  /** What ticking a payment means, shown under the title. */
  description?: string;
  onOpenChange: (open: boolean) => void;
  /** Counts the chosen payments towards the subject. */
  onConfirm: (subject: S, txIds: string[]) => Promise<void>;
  /** Shown when nothing matches */
  emptyText?: string;
}

const LOAN_DESCRIPTION =
  'These saved payments look like this loan\'s. Ticked ones count as paid EMIs. If you had entered some as "already paid", that number goes down by the same amount, so nothing is counted twice.';

function LinkPaymentsForm<S extends LinkSubject>({ subject: loan, candidates, isLoading, currency, description, emptyText, onOpenChange, onConfirm }: Omit<LinkPaymentsDialogProps<S>, "subject"> & { subject: S }) {
  // Strong matches (the name and the amount both fit) start ticked; the rest are the user's call.
  const [selected, setSelected] = useState<Set<string>>(() => new Set(candidates.filter((c) => c.score >= 3).map((c) => c.tx.id)));
  const [saving, setSaving] = useState(false);

  const chosen = candidates.filter((c) => selected.has(c.tx.id));
  const total = chosen.reduce((s, c) => s + c.tx.amount, 0);
  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const confirm = async () => {
    setSaving(true);
    try {
      await onConfirm(loan, chosen.map((c) => c.tx.id));
      onOpenChange(false);
    } catch {
      // the screen has shown the error
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col max-h-[85vh] md:max-h-[68vh] p-0 gap-0" data-cy="link-payments-dialog">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
          <DialogTitle>Link payments to {loan.title}</DialogTitle>
          <DialogDescription>{description ?? LOAN_DESCRIPTION}</DialogDescription>
        </ResponsiveDialogHeader>

        <div className="overflow-y-auto px-4 py-2 flex-1">
          {isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Looking through your payments…</p>
          ) : candidates.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground" data-cy="link-empty">
              {emptyText ?? "No unlinked payments in the last 12 months mention this loan or its lender. You can still link one from its Edit screen."}
            </p>
          ) : (
            <ul className="divide-y">
              {candidates.map(({ tx, reasons }) => (
                <li key={tx.id} className="flex items-center gap-3 py-2.5" data-cy="link-row">
                  <Checkbox
                    id={`link-${tx.id}`}
                    checked={selected.has(tx.id)}
                    onCheckedChange={(v) => toggle(tx.id, v === true)}
                    data-cy="link-check"
                  />
                  <label htmlFor={`link-${tx.id}`} className="flex-1 min-w-0 cursor-pointer">
                    <span className="block text-sm font-medium truncate">{tx.counterParty || tx.category}</span>
                    <span className="block text-xs text-muted-foreground truncate">
                      {tx.transactionDate.slice(0, 10)} · {reasons.join(", ")}
                    </span>
                  </label>
                  <span className="text-sm font-semibold">{formatMoney(tx.amount, currency)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ResponsiveDialogFooter className="px-6 py-4 border-t shrink-0 flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button className="flex-1" disabled={chosen.length === 0 || saving} onClick={() => void confirm()} data-cy="link-confirm">
            {chosen.length === 0 ? "Link payments" : `Link ${chosen.length} (${formatMoney(total, currency)})`}
          </Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Counts saved payments towards a loan or a person. Presentational: the screen does the saving and the toast. */
export function LinkPaymentsDialog<S extends LinkSubject>({ subject, ...rest }: LinkPaymentsDialogProps<S>) {
  if (!subject) return null;
  // Remounts when the list arrives, so the strong matches start ticked.
  return <LinkPaymentsForm key={`${subject.id}-${rest.isLoading}-${rest.candidates.length}`} subject={subject} {...rest} />;
}
