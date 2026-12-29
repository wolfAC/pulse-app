"use client";

/**
 * The sheets of the Commitments tab, one per route. Each opens from a link or `router.push`, closes with
 * `useCloseRoute`, and owns its save handler and toasts (the dialogs stay presentational).
 */
import { useCloseRoute } from "@/hooks/use-close-route";
import { useRouter } from "next/navigation";
import type { RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useRouteId } from "@/hooks/useEditParam";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import {
  useAddLoan,
  useAddRecurring,
  useSkipRecurring,
  useLinkLoanPayments,
  usePostRecurring,
  useUpdateRecurring,
} from "../../hooks/mutations";
import { useLoanLinkCandidates, useLoans, useRecurring } from "../../hooks/queries";
import { formatMoney } from "../../utils/money";
import { loanProgress } from "../../utils/loan";
import { CommitmentDialog } from "../commitment-dialog";
import { LinkPaymentsDialog } from "../link-payments-dialog";
import { tenureInMonths, type LoanSubmit } from "../loan-dialog";
import { LoanScheduleDialog } from "../loan-schedule-dialog";
import { PostRecurringDialog } from "../post-recurring-dialog";

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function useCommitmentContext() {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const activeContext = usePrefs((p) => p.activeContext).data ?? DEFAULT_PREFS.activeContext;
  const context = activeContext === "work" ? ("work" as const) : ("personal" as const);
  return { currency, context, money: (n: number) => formatMoney(n, currency) };
}

/** Add a recurring payment or a loan (they share one page, with a switch), or edit a recurring payment. */
export function CommitmentRoute({ mode, tab = "recurring" }: { mode: "add" | "edit"; tab?: "recurring" | "loan" }) {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { context } = useCommitmentContext();
  const { recurring, isLoading } = useRecurring(currentEmail);
  const addRecurring = useAddRecurring();
  const updateRecurring = useUpdateRecurring();
  const addLoan = useAddLoan();
  const item = mode === "edit" ? recurring.find((r) => r.id === id) : undefined;

  const handleSaveRecurring = async (data: RecurringFormValues) => {
    try {
      if (item) {
        await updateRecurring.mutateAsync({
          id: item.id,
          updates: {
            title: data.title,
            type: data.type,
            category: data.category,
            amount: data.amount,
            frequency: data.frequency,
            nextDueDate: data.startDate,
            counterParty: data.counterParty || undefined,
            endDate: data.endDate || undefined,
          },
        });
        toast({ title: "Recurring payment updated", description: `${data.title} was saved.` });
      } else {
        await addRecurring.mutateAsync({
          userEmail: currentEmail,
          title: data.title,
          type: data.type,
          category: data.category,
          amount: data.amount,
          frequency: data.frequency,
          nextDueDate: data.startDate,
          counterParty: data.counterParty || undefined,
          endDate: data.endDate || undefined,
          context,
        });
        toast({ title: "Recurring payment added", description: `${data.title} will remind you on each due date.` });
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save", description: errorText(e, "Something went wrong while saving.") });
      throw e;
    }
  };

  const handleSaveLoan = async (data: LoanSubmit) => {
    try {
      if (data.mode === "quick") {
        const v = data.values;
        await addLoan.mutateAsync({
          mode: "quick",
          userEmail: currentEmail,
          title: v.title,
          lender: v.lender,
          emi: v.emi,
          left: v.left,
          paid: v.paid,
          nextEmiDate: v.nextEmiDate,
          schedule: v.schedule,
          context,
        });
        toast({ title: "Loan added", description: `${v.title} is saved, with a reminder for each EMI.` });
      } else {
        const v = data.values;
        await addLoan.mutateAsync({
          userEmail: currentEmail,
          title: v.title,
          lender: v.lender || undefined,
          principal: v.principal,
          annualRatePct: v.annualRatePct,
          rateType: v.rateType,
          tenureMonths: tenureInMonths(v.tenureValue, v.tenureUnit),
          emiAmount: v.emiAmount === "" || v.emiAmount == null ? undefined : Number(v.emiAmount),
          firstEmiDate: v.firstEmiDate,
          context,
        });
        toast({ title: "Loan added", description: `${v.title} is saved, with a monthly EMI reminder.` });
      }
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save the loan", description: errorText(e, "Something went wrong while saving.") });
      throw e;
    }
  };

  if (mode === "edit" && (isLoading || !item)) return null;

  return (
    <CommitmentDialog
      open
      defaultTab={tab}
      item={item}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onSaveRecurring={handleSaveRecurring}
      onSaveLoan={handleSaveLoan}
    />
  );
}

/** Confirm a due payment, with its amount and date open to change for this one time. */
export function PostRecurringRoute() {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { money } = useCommitmentContext();
  const { recurring } = useRecurring(currentEmail);
  const postRecurring = usePostRecurring();
  const skipRecurring = useSkipRecurring();
  const item = recurring.find((r) => r.id === id) ?? null;

  const handlePosted = async (target: NonNullable<typeof item>, values: { amount: number; date: string }) => {
    try {
      const result = await postRecurring.mutateAsync({ id: target.id, due: target.nextDueDate, amount: values.amount, date: values.date });
      toast({ title: "Payment recorded", description: `${target.title}: ${money(values.amount)} added to your transactions.` });
      if (result.loanClosed) toast({ title: "Loan fully paid", description: `That was the last EMI of ${target.title.replace(/ EMI$/, "")}.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not record the payment", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleSkip = async (target: NonNullable<typeof item>) => {
    try {
      await skipRecurring.mutateAsync({ id: target.id, due: target.nextDueDate });
      toast({ title: "Skipped", description: `${target.title} for ${target.nextDueDate} was skipped. Nothing was recorded.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not skip", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  return (
    <PostRecurringDialog
      item={item}
      onSkip={handleSkip}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onConfirm={handlePosted}
    />
  );
}

/** Tick the saved payments that belong to a loan. */
export function LoanLinkRoute() {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { currency, money } = useCommitmentContext();
  const { loans } = useLoans(currentEmail);
  const loan = loans.find((l) => l.id === id) ?? null;
  const { candidates, isLoading } = useLoanLinkCandidates(loan?.id ?? null);
  const linkPayments = useLinkLoanPayments();

  const handleLink = async (target: NonNullable<typeof loan>, txIds: string[]) => {
    try {
      const result = await linkPayments.mutateAsync({ loanId: target.id, txIds });
      toast({
        title: result.linked === 1 ? "1 payment linked" : `${result.linked} payments linked`,
        description: `${target.title}: ${money(result.amount)} now counts as paid.`,
      });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not link the payments", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  return (
    <LinkPaymentsDialog
      subject={loan}
      candidates={candidates}
      isLoading={isLoading}
      currency={currency}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onConfirm={handleLink}
    />
  );
}

/** The loan's instalments. */
export function LoanScheduleRoute() {
  const router = useRouter();
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { currency } = useCommitmentContext();
  const { loans, paid } = useLoans(currentEmail);
  const loan = loans.find((l) => l.id === id);
  if (!loan) return null;
  const progress = loanProgress(loan, paid[loan.id] ?? { count: 0, amount: 0 });

  return (
    <LoanScheduleDialog
      loan={loan}
      paidCount={progress.scheduledPaid}
      remaining={progress.remainingAmount}
      currency={currency}
      onLink={() => router.replace(`/finance/loan/link/${loan.id}`)}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    />
  );
}
