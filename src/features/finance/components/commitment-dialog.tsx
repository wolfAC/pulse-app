"use client";

import { useState } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import type { RecurringTransaction } from "@/db/types";
import type { RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import { LoanBody, type LoanSubmit } from "./loan-dialog";
import { RecurringBody } from "./recurring-dialog";

export type CommitmentTab = "recurring" | "loan";

export interface CommitmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which form it opens on. Ignored when editing a payment. */
  defaultTab?: CommitmentTab;
  /** Set to edit an existing recurring payment. */
  item?: RecurringTransaction;
  onSaveRecurring: (data: RecurringFormValues) => Promise<void>;
  onSaveLoan: (data: LoanSubmit) => Promise<void>;
}

function CommitmentDialogInner({ open, onOpenChange, defaultTab = "recurring", item, onSaveRecurring, onSaveLoan }: CommitmentDialogProps) {
  const [tab, setTab] = useState<CommitmentTab>(item ? "recurring" : defaultTab);
  const close = () => onOpenChange(false);
  const loan = tab === "loan";

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage plates={loan ? "pale-navy" : "navy-pale"}>
      <ResponsiveDialogContent data-cy={loan ? "loan-dialog" : "recurring-dialog"}>
        <ResponsiveDialogHeader
          actions={item ? undefined : (
            <Segments
              label="What to add"
              dataCy="commitment-tab"
              value={tab}
              onValueChange={setTab}
              options={[{ value: "recurring", label: "Repeating" }, { value: "loan", label: "Loan" }]}
              className="h-9 w-48"
            />
          )}
        >
          <DialogTitle>{loan ? "What are you paying off?" : "What repeats?"}</DialogTitle>
          <DialogDescription>
            {loan ? "Track what you owe a lender and its EMI reminders." : "You get a reminder on each due date and confirm it before anything is recorded."}
          </DialogDescription>
        </ResponsiveDialogHeader>

        {loan ? <LoanBody onSave={onSaveLoan} onDone={close} /> : <RecurringBody item={item} onSave={onSaveRecurring} onDone={close} />}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** Add a recurring payment or a loan, or edit a recurring payment. Presentational: the screen saves and shows the toasts. */
export function CommitmentDialog(props: CommitmentDialogProps) {
  // Remounts for each opening (and each payment) so the forms start clean.
  return <CommitmentDialogInner key={`${props.open}-${props.item?.id ?? "new"}-${props.defaultTab ?? "recurring"}`} {...props} />;
}
