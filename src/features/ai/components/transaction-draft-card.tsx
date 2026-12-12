"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import type { DraftStatus } from "../hooks/use-assistant-chat";
import { categoryOptions, type TransactionDraft } from "../utils/transaction-draft";

interface TransactionDraftCardProps {
  id: string;
  draft: TransactionDraft;
  status: DraftStatus;
  error?: string;
  /** One-line summary, shown once the draft is saved or cancelled. */
  summary: string;
  onChange: (draft: TransactionDraft) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const SOURCE_NOTE: Record<TransactionDraft["categorySource"], string | null> = {
  memory: "Category from a rule you saved.",
  keywords: "Category guessed from your words.",
  model: "Category suggested by the on-device model.",
  user: null,
  none: null,
};

/** Presentational: shows what the assistant understood and lets the user fix it. It never saves by itself. */
export function TransactionDraftCard({ id, draft, status, error, summary, onChange, onConfirm, onCancel }: TransactionDraftCardProps) {
  if (status === "saved" || status === "cancelled") {
    return (
      <p className="text-xs text-muted-foreground" data-cy="draft-result" data-cy-status={status}>
        {status === "saved" ? "Saved: " : "Cancelled: "}
        {summary}
      </p>
    );
  }

  const busy = status === "saving";
  const options = categoryOptions(draft.type, draft.context);
  const note = SOURCE_NOTE[draft.categorySource];

  return (
    <div className="space-y-2 rounded-xl border bg-background p-3" data-cy="draft-card">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {draft.type === "income" ? "Income" : "Expense"}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`${id}-amount`}>Amount</Label>
          <Input
            id={`${id}-amount`}
            data-cy="draft-amount"
            type="number"
            inputMode="decimal"
            min={0}
            value={Number.isNaN(draft.amount) ? "" : draft.amount}
            disabled={busy}
            onChange={(e) => onChange({ ...draft, amount: e.target.value === "" ? Number.NaN : Number(e.target.value) })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-date`}>Date</Label>
          <Input
            id={`${id}-date`}
            data-cy="draft-date"
            type="date"
            value={draft.date}
            disabled={busy}
            onChange={(e) => onChange({ ...draft, date: e.target.value })}
          />
        </div>
        <div className="space-y-1">
          <Label>Category</Label>
          <Select
            value={draft.category}
            disabled={busy}
            onValueChange={(category) => onChange({ ...draft, category, categorySource: "user" })}
          >
            <SelectTrigger data-cy="draft-category">
              <SelectValue placeholder="Select category" />
            </SelectTrigger>
            <SelectContent>
              {options.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-party`}>{draft.type === "income" ? "From" : "Paid to"}</Label>
          <Input
            id={`${id}-party`}
            data-cy="draft-party"
            value={draft.counterParty ?? ""}
            disabled={busy}
            onChange={(e) => onChange({ ...draft, counterParty: e.target.value || undefined })}
          />
        </div>
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive" data-cy="draft-error">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" data-cy="draft-confirm" disabled={busy || !draft.category} onClick={onConfirm}>
          {busy ? "Saving…" : "Confirm and save"}
        </Button>
        <Button size="sm" variant="ghost" data-cy="draft-cancel" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
