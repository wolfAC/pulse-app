"use client";

import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import type { RecurringTransaction } from "@/db/types";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { AmountInput, POP_BODY, SaveButton } from "./form-parts";

interface PostValues {
  amount: number;
  date: string;
}

export interface PostRecurringDialogProps {
  /** The payment being recorded; the dialog is closed when this is null. */
  item: RecurringTransaction | null;
  onOpenChange: (open: boolean) => void;
  /** Records it. `amount` and `date` are what the user confirmed for this one payment. */
  onConfirm: (item: RecurringTransaction, values: PostValues) => Promise<void>;
  /** Moves it to the next date without recording anything. */
  onSkip: (item: RecurringTransaction) => Promise<void>;
}

function PostRecurringForm({ item, onOpenChange, onConfirm, onSkip }: Omit<PostRecurringDialogProps, "item"> & { item: RecurringTransaction }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const {
    control,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm<PostValues>({ defaultValues: { amount: item.amount, date: item.nextDueDate } });

  const amount = watch("amount");
  const due = new Date(`${item.nextDueDate}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  const submit = async (values: PostValues) => {
    try {
      await onConfirm(item, values);
    } catch {
      return; // the screen has shown the error
    }
    onOpenChange(false);
  };
  const skip = async () => {
    try {
      await onSkip(item);
    } catch {
      return;
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange} asPage>
      <ResponsiveDialogContent data-cy="post-recurring-dialog">
        <ResponsiveDialogHeader>
          <DialogTitle>{item.type === "income" ? `Did ${item.title} come in?` : `Did you pay ${item.title}?`}</DialogTitle>
          <DialogDescription>Change the amount or date if this one was different. It is saved as a transaction.</DialogDescription>
        </ResponsiveDialogHeader>
        <form id="post-recurring-form" onSubmit={handleSubmit(submit)} className={POP_BODY}>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <AmountInput id="post-amount" aria-label="Amount" data-cy="post-amount-input" value={field.value} currency={currency} onValueChange={field.onChange} />
            )}
          />
          <p className="mb-2 text-[0.9375rem] text-muted-foreground">due on {due}</p>
          <FormCard>
            <div>
              <Label>Paid on</Label>
              <Controller
                control={control}
                name="date"
                render={({ field }) => (
                  <div>
                    <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="post-date-input" />
                  </div>
                )}
              />
            </div>
          </FormCard>
        </form>
        <ResponsiveDialogFooter>
          <SaveButton form="post-recurring-form" data-cy="post-confirm" disabled={!(amount > 0) || isSubmitting}>Yes, record it</SaveButton>
          <Button type="button" variant="ghost" onClick={() => void skip()} data-cy="post-skip">Skip this time</Button>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Confirm a due payment, with its amount and date open to change for this one time. */
export function PostRecurringDialog({ item, ...rest }: PostRecurringDialogProps) {
  if (!item) return null;
  return <PostRecurringForm key={`${item.id}-${item.nextDueDate}`} item={item} {...rest} />;
}
