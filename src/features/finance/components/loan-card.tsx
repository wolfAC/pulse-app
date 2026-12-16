"use client";

import { Check, Link2, ListOrdered, Trash2 } from "lucide-react";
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
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import type { Loan } from "@/db/types";
import { buildSchedule, dueDateOf, loanProgress, type LoanShape } from "../utils/loan";
import { formatMoney } from "../utils/money";

interface LoanCardProps {
  loan: Loan;
  paid: { count: number; amount: number };
  currency: string;
  onDelete: (loan: Loan) => void;
  /** Opens the dialog that counts saved payments towards this loan. */
  onLinkPayments?: (loan: Loan) => void;
}

const shapeOf = (loan: Loan): LoanShape => loan;

function Stat({ label, value, cy }: { label: string; value: string; cy: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold truncate" data-cy={cy}>{value}</p>
    </div>
  );
}

function ScheduleDialog({ loan, paidCount, currency, open, onOpenChange }: { loan: Loan; paidCount: number; currency: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const rows = useMemo(() => {
    const shape = shapeOf(loan);
    return buildSchedule(shape).map((r) => ({ ...r, due: r.date ?? dueDateOf(loan.firstEmiDate, r.n - 1, loan.emiDay) }));
  }, [loan]);
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent className="max-w-lg flex flex-col max-h-[85vh] md:max-h-[68vh] p-0 gap-0" data-cy="loan-schedule">
        <ResponsiveDialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle>{loan.title}: instalments</DialogTitle>
          <DialogDescription>Estimated split of each EMI into interest and principal. Ticked ones are paid.</DialogDescription>
        </ResponsiveDialogHeader>
        <div className="overflow-y-auto px-4 py-2">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className="text-left py-2 font-medium">#</th>
                <th className="text-left font-medium">Due</th>
                <th className="text-right font-medium">EMI</th>
                <th className="text-right font-medium">Interest</th>
                <th className="text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.n} className="border-t" data-cy="schedule-row" data-paid={r.n <= paidCount}>
                  <td className="py-1.5">{r.n <= paidCount ? <Check aria-label="Paid" className="size-4 text-success" /> : r.n}</td>
                  <td>{r.due}</td>
                  <td className="text-right">{formatMoney(r.payment, currency)}</td>
                  <td className="text-right text-muted-foreground">{formatMoney(r.interest, currency)}</td>
                  <td className="text-right text-muted-foreground">{formatMoney(r.balance, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/** One loan: how far along it is, what is paid, what is left. Figures are estimates from the schedule. */
export function LoanCard({ loan, paid, currency, onDelete, onLinkPayments }: LoanCardProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const p = useMemo(() => loanProgress(shapeOf(loan), paid), [loan, paid]);
  // Loans entered as "EMI and months left" carry no interest, so the interest figures are left out.
  const quick = loan.mode === "quick";
  const money = (n: number) => formatMoney(n, currency);

  return (
    <Card data-cy="loan-card" data-loan-title={loan.title}>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold truncate">{loan.title}</h3>
            <p className="text-xs text-muted-foreground truncate">
              {[loan.lender, loan.mode === "quick" ? null : `${loan.annualRatePct}% ${loan.rateType === "flat" ? "flat" : "reducing"}`, `${loan.tenureMonths} months`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <Badge variant={p.closed ? "secondary" : "default"} data-cy="loan-status">{p.closed ? "Closed" : "Active"}</Badge>
        </div>

        <div className="space-y-1.5">
          <Progress value={p.percentDone} aria-label="Loan progress" data-cy="loan-progress" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span data-cy="loan-count">{p.paidCount} of {loan.tenureMonths} EMIs paid</span>
            <span data-cy="loan-percent">{p.percentDone}% done</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Stat label="Paid so far" value={money(p.paidAmount)} cy="loan-paid" />
          <Stat label="Remaining" value={money(p.remainingAmount)} cy="loan-remaining" />
          <Stat label="Total payable" value={money(p.totalPayable)} cy="loan-total" />
          <Stat label="EMI" value={money(loan.emiAmount)} cy="loan-emi" />
          {quick ? (
            <>
              <Stat label="Instalments left" value={String(p.remainingInstalments)} cy="loan-left" />
              <Stat label="Last EMI" value={p.payoffDate} cy="loan-last" />
            </>
          ) : (
            <>
              <Stat label="Interest (paid / total)" value={`${money(p.interestPaid)} / ${money(p.totalInterest)}`} cy="loan-interest" />
              <Stat label="Still owed (est.)" value={money(p.outstandingPrincipal)} cy="loan-outstanding" />
            </>
          )}
        </div>

        <p className="text-xs text-muted-foreground" data-cy="loan-next">
          {p.closed ? `Fully paid. Last EMI was due ${p.payoffDate}.` : `Next EMI ${p.nextEmiDate} · last EMI ${p.payoffDate}`}
          {p.extraPaid > 0 && ` · ${money(p.extraPaid)} paid beyond the schedule`}
        </p>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setScheduleOpen(true)} data-cy="loan-schedule-open">
            <ListOrdered aria-hidden="true" className="size-4" /> Instalments
          </Button>
          {onLinkPayments && !loan.customSchedule?.length && !p.closed && (
            <Button variant="outline" size="sm" className="gap-2" onClick={() => onLinkPayments(loan)} data-cy="loan-link-open">
              <Link2 aria-hidden="true" className="size-4" /> Link past payments
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2 text-destructive" data-cy="loan-delete">
                <Trash2 aria-hidden="true" className="size-4" /> Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {loan.title}?</AlertDialogTitle>
                <AlertDialogDescription>
                  The loan and its monthly reminder are removed. EMIs you already recorded stay in your transactions.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => onDelete(loan)} data-cy="loan-delete-confirm">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
      <ScheduleDialog loan={loan} paidCount={p.scheduledPaid} currency={currency} open={scheduleOpen} onOpenChange={setScheduleOpen} />
    </Card>
  );
}
