"use client";

import { CalendarClock, Landmark, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import type { RecurringFormValues } from "@/lib/validation/schemas/finance.schema";
import type { Loan, RecurringTransaction } from "@/db/types";
import {
  useAddLoan,
  useAddRecurring,
  useDeleteLoan,
  useDeleteRecurring,
  useLinkLoanPayments,
  usePostRecurring,
  useSetCashBalance,
  useSkipRecurring,
  useUpdateRecurring,
} from "../hooks/mutations";
import { useDebts, useLoanLinkCandidates, useLoans, useOutlook, useRecurring } from "../hooks/queries";
import { dueItems, dueLabel, FREQUENCY_LABELS, missedCount, todayLocal } from "../utils/recurrence";
import { formatMoney } from "../utils/money";
import { LoanCard } from "./loan-card";
import { DebtsSection } from "./finance-debts";
import { DebtOverviewCard, ForecastCard } from "./forecast-card";
import { LinkPaymentsDialog } from "./link-payments-dialog";
import { LoanDialog, tenureInMonths, type LoanSubmit } from "./loan-dialog";
import { PostRecurringDialog } from "./post-recurring-dialog";
import { RecurringDialog } from "./recurring-dialog";

interface RecurringSectionProps {
  currentEmail: string;
  /** The Finance screen's "Add New" button opens the add form through these. */
  addOpen: boolean;
  onAddOpenChange: (open: boolean) => void;
}

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function RecurringSection({ currentEmail, addOpen, onAddOpenChange }: RecurringSectionProps) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const activeContext = usePrefs((p) => p.activeContext).data ?? DEFAULT_PREFS.activeContext;
  const context = activeContext === "work" ? "work" : "personal";
  const money = (n: number) => formatMoney(n, currency);

  const { recurring } = useRecurring(currentEmail);
  const { loans, paid } = useLoans(currentEmail);
  const { debts } = useDebts(currentEmail);
  const addRecurring = useAddRecurring();
  const updateRecurring = useUpdateRecurring();
  const deleteRecurring = useDeleteRecurring();
  const postRecurring = usePostRecurring();
  const skipRecurring = useSkipRecurring();
  const addLoan = useAddLoan();
  const deleteLoan = useDeleteLoan();
  const linkPayments = useLinkLoanPayments();
  const setCashBalance = useSetCashBalance();
  const cashBalance = usePrefs((p) => p.cashBalance).data ?? null;
  const [horizon, setHorizon] = useState(6);
  const outlook = useOutlook(currentEmail, horizon);

  const [editing, setEditing] = useState<RecurringTransaction | null>(null);
  const [posting, setPosting] = useState<RecurringTransaction | null>(null);
  const [loanOpen, setLoanOpen] = useState(false);
  const [linking, setLinking] = useState<Loan | null>(null);
  const { candidates, isLoading: candidatesLoading } = useLoanLinkCandidates(linking?.id ?? null);

  const today = todayLocal();
  const due = useMemo(() => dueItems(recurring, today), [recurring, today]);
  const dueIds = new Set(due.map((d) => d.id));
  const upcoming = recurring.filter((r) => !dueIds.has(r.id));
  // A loan's EMI is also listed here (tagged), so its amount or due date can be corrected.
  const loanRecurringIds = new Set(loans.map((l) => l.recurringId));

  const handlePosted = async (item: RecurringTransaction, values?: { amount: number; date: string }) => {
    try {
      const result = await postRecurring.mutateAsync({ id: item.id, due: item.nextDueDate, amount: values?.amount, date: values?.date });
      toast({
        title: "Payment recorded",
        description: `${item.title}: ${money(values?.amount ?? item.amount)} added to your transactions.`,
      });
      if (result.loanClosed) toast({ title: "Loan fully paid", description: `That was the last EMI of ${item.title.replace(/ EMI$/, "")}.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not record the payment", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleSkip = async (item: RecurringTransaction) => {
    try {
      await skipRecurring.mutateAsync({ id: item.id, due: item.nextDueDate });
      toast({ title: "Skipped", description: `${item.title} for ${item.nextDueDate} was skipped. Nothing was recorded.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not skip", description: errorText(e, "Something went wrong.") });
    }
  };

  const handleSaveRecurring = async (data: RecurringFormValues) => {
    try {
      if (editing) {
        await updateRecurring.mutateAsync({
          id: editing.id,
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

  const handleDeleteRecurring = async (item: RecurringTransaction) => {
    try {
      await deleteRecurring.mutateAsync(item.id);
      toast({ title: "Recurring payment deleted", description: `${item.title} was removed. Past transactions stay.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete", description: errorText(e, "Something went wrong.") });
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

  const handleLinkPayments = async (loan: Loan, txIds: string[]) => {
    try {
      const result = await linkPayments.mutateAsync({ loanId: loan.id, txIds });
      toast({
        title: result.linked === 1 ? "1 payment linked" : `${result.linked} payments linked`,
        description: `${loan.title}: ${money(result.amount)} now counts as paid.`,
      });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not link the payments", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleSaveBalance = async (amount: number | null) => {
    try {
      await setCashBalance.mutateAsync({ userEmail: currentEmail, amount });
      toast(amount === null ? { title: "Balance cleared", description: "Shortfall warnings are off until you set it again." } : { title: "Balance saved", description: `${money(amount)} is the starting point for the forecast.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save the balance", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleDeleteLoan = async (loan: { id: string; title: string }) => {
    try {
      await deleteLoan.mutateAsync(loan.id);
      toast({ title: "Loan deleted", description: `${loan.title} and its reminder were removed.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete the loan", description: errorText(e, "Something went wrong.") });
    }
  };

  const nothing = recurring.length === 0 && loans.length === 0 && debts.length === 0;

  return (
    <div className="space-y-6" data-cy="recurring-section">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate text-sm font-semibold">Commitments</h2>
        <div className="flex shrink-0 flex-nowrap gap-2">
          <Button variant="outline" size="sm" className="gap-2 whitespace-nowrap" onClick={() => onAddOpenChange(true)} data-cy="recurring-add">
            <Plus aria-hidden="true" className="size-4 shrink-0" /> Recurring payment
          </Button>
          <Button variant="outline" size="sm" className="gap-2 whitespace-nowrap" onClick={() => setLoanOpen(true)} data-cy="loan-add">
            <Landmark aria-hidden="true" className="size-4 shrink-0" /> Loan
          </Button>
        </div>
      </div>

      {nothing && (
        <EmptyState
          icon={Repeat}
          title="No recurring payments or loans yet"
          description="Add an EMI, rent or a subscription. You'll get a reminder on each due date and confirm it before it's recorded."
          action={{ label: "Add a recurring payment", onClick: () => onAddOpenChange(true), dataCy: "recurring-empty-add" }}
        />
      )}

      {due.length > 0 && (
        <section aria-label="Due now" className="space-y-2" data-cy="due-section">
          <h2 className="text-sm font-semibold">Due now</h2>
          {due.map((item) => {
            const missed = missedCount(item, today);
            return (
              <Card key={item.id} data-cy="due-row" data-title={item.title}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground" data-cy="due-label">
                      {dueLabel(item.nextDueDate, today)} · {item.nextDueDate}
                      {missed > 1 && ` · ${missed} due in total`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold" data-cy="due-amount">{money(item.amount)}</span>
                    <Button size="sm" disabled={postRecurring.isPending || skipRecurring.isPending} onClick={() => void handlePosted(item).catch(() => undefined)} data-cy="recurring-post">
                      Post
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setPosting(item)} data-cy="recurring-post-edit">
                      Change
                    </Button>
                    <Button size="sm" variant="ghost" disabled={postRecurring.isPending || skipRecurring.isPending} onClick={() => void handleSkip(item)} data-cy="recurring-skip">
                      Skip
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      )}

      {!nothing && <DebtOverviewCard outlook={outlook} currency={currency} />}
      {!nothing && (
        <ForecastCard
          outlook={outlook}
          currency={currency}
          horizon={horizon}
          onHorizonChange={setHorizon}
          balance={cashBalance}
          onSaveBalance={handleSaveBalance}
        />
      )}

      <DebtsSection currentEmail={currentEmail} currency={currency} />

      {(upcoming.length > 0 || loans.length > 0) && (
        <section aria-label="Recurring payments and loans" className="space-y-2" data-cy="upcoming-section">
          <h2 className="text-sm font-semibold">Recurring payments &amp; loans</h2>
          {loans.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2" data-cy="loans-section">
              {loans.map((loan) => (
                <LoanCard key={loan.id} loan={loan} paid={paid[loan.id] ?? { count: 0, amount: 0 }} currency={currency} onDelete={handleDeleteLoan} onLinkPayments={setLinking} />
              ))}
            </div>
          )}
          {upcoming.map((item) => (
            <Card key={item.id} data-cy="recurring-row" data-title={item.title}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium truncate flex items-center gap-2">
                    {item.title}
                    {!item.isActive && <Badge variant="secondary">Ended</Badge>}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <CalendarClock aria-hidden="true" className="size-3.5" />
                    <span data-cy="recurring-next">{item.isActive ? `${dueLabel(item.nextDueDate, today)} · ${item.nextDueDate}` : "No more payments"}</span>
                    <span>· {FREQUENCY_LABELS[item.frequency]}</span>
                    {loanRecurringIds.has(item.id) && <span>· Loan EMI</span>}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <span className="font-semibold mr-2">{money(item.amount)}</span>
                  <Button size="icon" variant="ghost" aria-label={`Edit ${item.title}`} onClick={() => setEditing(item)} data-cy="recurring-edit">
                    <Pencil aria-hidden="true" className="size-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="icon" variant="ghost" aria-label={`Delete ${item.title}`} className="text-destructive" data-cy="recurring-delete">
                        <Trash2 aria-hidden="true" className="size-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {item.title}?</AlertDialogTitle>
                        <AlertDialogDescription>No more reminders. Payments you already recorded stay in your transactions.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => void handleDeleteRecurring(item)} data-cy="recurring-delete-confirm">Delete</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      <RecurringDialog
        open={addOpen || !!editing}
        item={editing ?? undefined}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(null);
            onAddOpenChange(false);
          }
        }}
        onSave={handleSaveRecurring}
      />
      <LoanDialog open={loanOpen} onOpenChange={setLoanOpen} onSave={handleSaveLoan} />
      <LinkPaymentsDialog
        subject={linking}
        candidates={candidates}
        isLoading={candidatesLoading}
        currency={currency}
        onOpenChange={(open) => !open && setLinking(null)}
        onConfirm={handleLinkPayments}
      />
      <PostRecurringDialog
        item={posting}
        onOpenChange={(open) => !open && setPosting(null)}
        onConfirm={(item, values) => handlePosted(item, values)}
      />
    </div>
  );
}
