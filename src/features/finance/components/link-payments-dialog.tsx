"use client";

import { Banknote, Link2 } from "lucide-react";
import { useState } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Row, Tick } from "@/components/ui/plate-parts";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader, type PlatePair } from "@/components/ui/responsive-dialog";
import type { Transaction } from "@/db/types";
import { CATEGORY_ICONS } from "../utils/category-icons";
import type { LinkCandidate } from "../utils/loan-link";
import { formatMoney } from "../utils/money";
import { POP_BODY, SaveButton } from "./form-parts";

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
  /** The question on the upper plate. */
  question?: string;
  /** What ticking a payment means. */
  description?: string;
  plates?: PlatePair;
  onOpenChange: (open: boolean) => void;
  /** Counts the chosen payments towards the subject. */
  onConfirm: (subject: S, txIds: string[]) => Promise<void>;
  /** Shown when nothing matches */
  emptyText?: string;
}

const LOAN_DESCRIPTION =
  'Ticked payments count as paid EMIs. If you had entered some as "already paid", that number goes down by the same amount, so nothing is counted twice.';

function LinkPaymentsForm<S extends LinkSubject>({ subject, candidates, isLoading, currency, question, description, plates = "blue-pale", emptyText, onOpenChange, onConfirm }: Omit<LinkPaymentsDialogProps<S>, "subject"> & { subject: S }) {
  // Strong matches (the name and the amount both fit) start ticked; the rest are the user's call.
  const [selected, setSelected] = useState<Set<string>>(() => new Set(candidates.filter((c) => c.score >= 3).map((c) => c.tx.id)));
  const [saving, setSaving] = useState(false);

  const chosen = candidates.filter((c) => selected.has(c.tx.id));
  const total = chosen.reduce((s, c) => s + c.tx.amount, 0);
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const confirm = async () => {
    setSaving(true);
    try {
      await onConfirm(subject, chosen.map((c) => c.tx.id));
      onOpenChange(false);
    } catch {
      // the screen has shown the error
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange} plates={plates}>
      <ResponsiveDialogContent data-cy="link-payments-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>{question ?? `Which are for ${subject.title}?`}</DialogTitle>
          <DialogDescription>{description ?? LOAN_DESCRIPTION}</DialogDescription>
        </ResponsiveDialogHeader>

        <div className={POP_BODY}>
          {isLoading ? (
            <p className="py-4 text-muted-foreground">Looking through your payments…</p>
          ) : candidates.length === 0 ? (
            <p className="py-4 text-muted-foreground" data-cy="link-empty">
              {emptyText ?? "No unlinked payments in the last 12 months mention this loan or its lender. You can still link one from the payment itself."}
            </p>
          ) : (
            candidates.map(({ tx, reasons }) => {
              const name = tx.counterParty || tx.category;
              const checked = selected.has(tx.id);
              const date = new Date(tx.transactionDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
              return (
                <Row
                  key={tx.id}
                  icon={CATEGORY_ICONS[tx.category] ?? Banknote}
                  title={name}
                  sub={`${date}, ${reasons.join(", ")}`}
                  value={formatMoney(tx.amount, currency)}
                  onOpen={() => toggle(tx.id)}
                  data-cy="link-row"
                  end={<Tick checked={checked} data-state={checked ? "checked" : "unchecked"} aria-label={`${name}, ${date}`} onClick={() => toggle(tx.id)} data-cy="link-check" />}
                />
              );
            })
          )}
          {chosen.length > 0 && <p className="py-3 text-[0.9375rem] text-muted-foreground">{formatMoney(total, currency)} ticked</p>}
        </div>

        <ResponsiveDialogFooter>
          <SaveButton type="button" icon={<Link2 aria-hidden="true" />} disabled={chosen.length === 0 || saving} onClick={() => void confirm()} data-cy="link-confirm">
            {chosen.length === 0 ? "Link payments" : `Link ${chosen.length} ${chosen.length === 1 ? "payment" : "payments"}`}
          </SaveButton>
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
