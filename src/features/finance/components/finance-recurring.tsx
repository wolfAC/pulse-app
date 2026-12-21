"use client";

import { ArrowDownLeft, CalendarClock, Landmark, LineChart, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import type { RecurringTransaction } from "@/db/types";
import {
  useDeleteLoan,
  useDeleteRecurring,
  usePostRecurring,
  useSetCashBalance,
  useSkipRecurring,
} from "../hooks/mutations";
import { useDebts, useLoans, useRecurring } from "../hooks/queries";
import { dueItems, dueLabel, FREQUENCY_LABELS, missedCount, todayLocal } from "../utils/recurrence";
import { formatMoney } from "../utils/money";
import { LoanCard } from "./loan-card";
import { DebtsSection } from "./finance-debts";
import { DebtOverviewCard, debtOverviewSummary, ForecastCard, forecastSummary, hasDebtOverview } from "./forecast-card";
import type { Outlook } from "../utils/forecast";
import { AccordionSection } from "./commitments-accordion";
import { GroupLabel, IconTile } from "./commitments-ui";

interface RecurringSectionProps {
  currentEmail: string;
  /** The forecast, worked out once by the screen (it also needs it to know which sections exist). */
  outlook: Outlook;
  horizon: number;
  onHorizonChange: (months: number) => void;
}

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function RecurringSection({ currentEmail, outlook, horizon, onHorizonChange }: RecurringSectionProps) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const money = (n: number) => formatMoney(n, currency);

  const { recurring } = useRecurring(currentEmail);
  const { loans, paid } = useLoans(currentEmail);
  const { debts } = useDebts(currentEmail);
  const deleteRecurring = useDeleteRecurring();
  const postRecurring = usePostRecurring();
  const skipRecurring = useSkipRecurring();
  const deleteLoan = useDeleteLoan();
  const setCashBalance = useSetCashBalance();
  const cashBalance = usePrefs((p) => p.cashBalance).data ?? null;

  const router = useRouter();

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

  const handleDeleteRecurring = async (item: RecurringTransaction) => {
    try {
      await deleteRecurring.mutateAsync(item.id);
      toast({ title: "Recurring payment deleted", description: `${item.title} was removed. Past transactions stay.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete", description: errorText(e, "Something went wrong.") });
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

  const dueTotal = due.reduce((sum, d) => sum + d.amount, 0);
  const forecast = forecastSummary(outlook, horizon, money);

  return (
    <>
      {due.length > 0 && (
        <AccordionSection
          id="due"
          dataCy="due-section"
          icon={CalendarClock}
          tone="warning"
          title="Due now"
          summary={`${due.length} ${due.length === 1 ? "payment" : "payments"} · ${money(dueTotal)}`}
          summaryTone="warning"
        >
          {due.map((item) => {
            const missed = missedCount(item, today);
            return (
              <Card key={item.id} data-cy="due-row" data-title={item.title} className="gap-0 rounded-3xl border-warning/30 bg-warning/5 py-0">
                <CardContent className="space-y-4 p-4">
                  <div className="flex items-center gap-3">
                    <IconTile icon={CalendarClock} tone="warning" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{item.title}</p>
                      <p className="text-xs text-muted-foreground" data-cy="due-label">
                        {dueLabel(item.nextDueDate, today)} · {item.nextDueDate}
                        {missed > 1 && ` · ${missed} due in total`}
                      </p>
                    </div>
                    <span className="shrink-0 text-lg font-semibold tabular-nums" data-cy="due-amount">{money(item.amount)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button className="flex-1" disabled={postRecurring.isPending || skipRecurring.isPending} onClick={() => void handlePosted(item).catch(() => undefined)} data-cy="recurring-post">
                      Post
                    </Button>
                    <Button variant="outline" onClick={() => router.push(`/finance/recurring/post/${item.id}`)} data-cy="recurring-post-edit">
                      Change
                    </Button>
                    <Button variant="ghost" disabled={postRecurring.isPending || skipRecurring.isPending} onClick={() => void handleSkip(item)} data-cy="recurring-skip">
                      Skip
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </AccordionSection>
      )}

      {!nothing && (
        <AccordionSection
          id="outlook"
          dataCy="outlook-section"
          icon={LineChart}
          tone={forecast.tone === "danger" ? "danger" : "primary"}
          title="Outlook"
          // A shortfall comes first; otherwise what is still owed; otherwise just the horizon.
          summary={forecast.tone === "danger" || !hasDebtOverview(outlook) ? forecast.text : debtOverviewSummary(outlook, money)}
          summaryTone={forecast.tone}
        >
          {hasDebtOverview(outlook) && <DebtOverviewCard outlook={outlook} currency={currency} />}
          <ForecastCard outlook={outlook} currency={currency} horizon={horizon} onHorizonChange={onHorizonChange} balance={cashBalance} onSaveBalance={handleSaveBalance} />
        </AccordionSection>
      )}

      <DebtsSection currentEmail={currentEmail} currency={currency} />

      <AccordionSection
        id="recurring"
        dataCy="upcoming-section"
        icon={Repeat}
        tone="primary"
        title="Recurring payments & loans"
        summary={nothing ? "Nothing set up yet" : `${upcoming.length + due.length} recurring · ${loans.length} ${loans.length === 1 ? "loan" : "loans"}`}
        action={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="outline" className="rounded-full" data-cy="commitments-add">
                <Plus aria-hidden="true" className="size-4" />
                <span className="sr-only">Add recurring payment or loan</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => router.push("/finance/recurring/add")} data-cy="recurring-add">
                <Repeat aria-hidden="true" /> Recurring payment
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push("/finance/loan/add")} data-cy="loan-add">
                <Landmark aria-hidden="true" /> Loan
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      >
        {nothing && (
          <EmptyState
            className="min-h-72 flex-1 py-6"
            icon={Repeat}
            title="No recurring payments or loans yet"
            description="Add an EMI, rent or a subscription. You'll get a reminder on each due date and confirm it before it's recorded."
            action={{ label: "Add a recurring payment", onClick: () => router.push("/finance/recurring/add"), dataCy: "recurring-empty-add" }}
          />
        )}

        {loans.length > 0 && (
          <div className="space-y-2" data-cy="loans-wrap">
            <GroupLabel>Loans</GroupLabel>
            <div className="grid gap-3 md:grid-cols-2" data-cy="loans-section">
              {loans.map((loan) => (
                <LoanCard key={loan.id} loan={loan} paid={paid[loan.id] ?? { count: 0, amount: 0 }} currency={currency} onDelete={handleDeleteLoan} onLinkPayments={(l) => router.push(`/finance/loan/link/${l.id}`)} />
              ))}
            </div>
          </div>
        )}
        {upcoming.length > 0 && (
          <div className="space-y-2">
            <GroupLabel>Payments</GroupLabel>
            <ul className="divide-y divide-border/60 overflow-hidden rounded-3xl border border-border bg-card/60 shadow-surface">
              {upcoming.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3.5" data-cy="recurring-row" data-title={item.title}>
                  <IconTile icon={item.type === "income" ? ArrowDownLeft : Repeat} tone={item.type === "income" ? "success" : "primary"} />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium">
                      <span className="truncate">{item.title}</span>
                      {!item.isActive && <Badge variant="neutral">Ended</Badge>}
                      {loanRecurringIds.has(item.id) && <Badge variant="soft">Loan EMI</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span data-cy="recurring-next">{item.isActive ? `${dueLabel(item.nextDueDate, today)} · ${item.nextDueDate}` : "No more payments"}</span>
                      <span> · {FREQUENCY_LABELS[item.frequency]}</span>
                    </p>
                  </div>
                  <span className={cn("shrink-0 text-[0.9375rem] font-semibold tabular-nums", item.type === "income" && "text-success")}>{money(item.amount)}</span>
                  <div className="flex shrink-0 items-center">
                    <Button size="icon-sm" variant="ghost" className="rounded-lg text-muted-foreground hover:text-foreground" aria-label={`Edit ${item.title}`} onClick={() => router.push(`/finance/recurring/edit/${item.id}`)} data-cy="recurring-edit">
                      <Pencil aria-hidden="true" className="size-4" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="icon-sm" variant="ghost" aria-label={`Delete ${item.title}`} className="rounded-lg text-muted-foreground hover:text-destructive" data-cy="recurring-delete">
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
                </li>
              ))}
            </ul>
          </div>
        )}
      </AccordionSection>
    </>
  );
}
