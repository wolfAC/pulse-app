"use client";

import { Landmark, Repeat } from "lucide-react";
import { useState } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NavTabs } from "@/components/ui/nav-tabs";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import type { RecurringTransaction } from "@/db/types";
import type { RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import { LoanBody, type LoanSubmit } from "./loan-dialog";
import { RecurringBody } from "./recurring-dialog";

export type CommitmentTab = "recurring" | "loan";

export interface CommitmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which tab it opens on. Ignored when editing a payment. */
  defaultTab?: CommitmentTab;
  /** Set to edit an existing recurring payment (then there is no Loan tab). */
  item?: RecurringTransaction;
  onSaveRecurring: (data: RecurringFormValues) => Promise<void>;
  onSaveLoan: (data: LoanSubmit) => Promise<void>;
}

function CommitmentDialogInner({
  open,
  onOpenChange,
  defaultTab = "recurring",
  item,
  onSaveRecurring,
  onSaveLoan,
}: CommitmentDialogProps) {
  const isEditing = !!item;
  const isNarrow = useIsMobile();
  const [tab, setTab] = useState<CommitmentTab>(isEditing ? "recurring" : defaultTab);
  const close = () => onOpenChange(false);

  // Recurring payment or loan: one page, one switch. Editing a payment has nothing to switch to.
  const tabsNav = isEditing ? null : (
    <NavTabs
      value={tab}
      onValueChange={setTab}
      fullWidthOnMobile
      tabs={[
        {
          value: "recurring" as const,
          label: (
            <span className="flex items-center gap-1.5" data-cy="commitment-tab-recurring">
              <Repeat aria-hidden="true" className="size-4" />
              Recurring payment
            </span>
          ),
        },
        {
          value: "loan" as const,
          label: (
            <span className="flex items-center gap-1.5" data-cy="commitment-tab-loan">
              <Landmark aria-hidden="true" className="size-4" />
              Loan
            </span>
          ),
        },
      ]}
    />
  );

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} asPage integrated>
      <ResponsiveDialogContent
        className="max-w-lg flex flex-col h-[90vh] p-0 gap-0"
        showCloseButton={true}
        data-cy={tab === "loan" ? "loan-dialog" : "recurring-dialog"}
      >
        <ResponsiveDialogHeader
          className="px-6 pt-6 pb-4 shrink-0 border-b"
          actions={!isNarrow ? tabsNav : undefined}
        >
          <DialogTitle>
            {isEditing ? "Edit recurring payment" : tab === "loan" ? "Add a loan" : "Add recurring payment"}
          </DialogTitle>
          <DialogDescription>
            {tab === "loan"
              ? "Track what you owe a lender and its EMI reminders."
              : "You get a reminder on each due date and confirm it before anything is recorded."}
          </DialogDescription>
        </ResponsiveDialogHeader>

        {isNarrow && tabsNav && <div className="shrink-0 px-4 pb-4">{tabsNav}</div>}

        {tab === "loan" ? (
          <LoanBody onSave={onSaveLoan} onDone={close} />
        ) : (
          <RecurringBody item={item} onSave={onSaveRecurring} onDone={close} />
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/**
 * Add a recurring payment or a loan on one full page, with a switch between the
 * two (the same page style as the savings goal). Presentational: the screen
 * saves and shows the toasts.
 */
export function CommitmentDialog(props: CommitmentDialogProps) {
  // Remounts for each opening (and each payment) so the forms start clean.
  return (
    <CommitmentDialogInner
      key={`${props.open}-${props.item?.id ?? "new"}-${props.defaultTab ?? "recurring"}`}
      {...props}
    />
  );
}
