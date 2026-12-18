"use client";

import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import type { RecurringTransaction } from "@/db/types";

interface PostValues {
  amount: number;
  date: string;
}

export interface PostRecurringDialogProps {
  /** The payment being recorded; the dialog is closed when this is null. */
  item: RecurringTransaction | null;
  onOpenChange: (open: boolean) => void;
  /** Records it. `amount` and `date` are what the user confirmed for this one payment. */
  onConfirm: (item: RecurringTransaction, values: { amount: number; date: string }) => Promise<void>;
}

function PostRecurringForm({ item, onOpenChange, onConfirm }: Omit<PostRecurringDialogProps, "item"> & { item: RecurringTransaction }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const {
    control,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm<PostValues>({ defaultValues: { amount: item.amount, date: item.nextDueDate } });

  const amount = watch("amount");
  const submit = async (values: PostValues) => {
    try {
      await onConfirm(item, values);
    } catch {
      return; // the screen has shown the error
    }
    onOpenChange(false);
  };

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-md flex flex-col p-0 gap-0" data-cy="post-recurring-dialog">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
          <DialogTitle>Record {item.title}</DialogTitle>
          <DialogDescription>
            Change the amount or date if this one was different. It is saved as a transaction.
          </DialogDescription>
        </ResponsiveDialogHeader>
        <form id="post-recurring-form" onSubmit={handleSubmit(submit)} className="px-6 py-4 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="post-amount">Amount</Label>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => (
                <CurrencyInput
                  id="post-amount"
                  data-cy="post-amount-input"
                  value={field.value}
                  currency={currency}
                  onValueChange={field.onChange}
                />
              )}
            />
          </div>
          <div className="space-y-2">
            <Label>Paid on</Label>
            <Controller
              control={control}
              name="date"
              render={({ field }) => <DateFilter value={field.value} onChange={field.onChange} variant="full" dataCy="post-date-input" />}
            />
          </div>
        </form>
        <ResponsiveDialogFooter className="px-6 py-4 border-t flex flex-row gap-3 sm:gap-4">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            form="post-recurring-form"
            type="submit"
            data-cy="post-confirm"
            disabled={!(amount > 0) || isSubmitting}
          >
            Record payment
          </Button>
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
