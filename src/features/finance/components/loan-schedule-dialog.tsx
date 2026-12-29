"use client";

import { Calendar, Check, Link2 } from "lucide-react";
import { useMemo } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Row } from "@/components/ui/plate-parts";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import type { Loan } from "@/db/types";
import { buildSchedule, dueDateOf } from "../utils/loan";
import { formatMoney } from "../utils/money";
import { POP_BODY, SaveButton } from "./form-parts";

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

interface LoanScheduleDialogProps {
  loan: Loan;
  paidCount: number;
  remaining: number;
  currency: string;
  onOpenChange: (open: boolean) => void;
  onLink: () => void;
}

/** A loan's instalments: the ones to come first, then the paid ones, newest first. Interest and balance are estimates. */
export function LoanScheduleDialog({ loan, paidCount, remaining, currency, onOpenChange, onLink }: LoanScheduleDialogProps) {
  const rows = useMemo(
    () => buildSchedule(loan).map((r) => ({ ...r, due: r.date ?? dueDateOf(loan.firstEmiDate, r.n - 1, loan.emiDay) })),
    [loan],
  );
  const coming = rows.filter((r) => r.n > paidCount);
  const last = rows.at(-1);
  const money = (n: number) => formatMoney(n, currency);

  return (
    <ResponsiveDialog open onOpenChange={onOpenChange} plates="navy-pale">
      <ResponsiveDialogContent data-cy="loan-schedule">
        <ResponsiveDialogHeader>
          <DialogTitle>{`${paidCount} of ${rows.length} paid`}</DialogTitle>
          <DialogDescription className="sr-only">{`Instalments of ${loan.title}. Interest and balance are estimates.`}</DialogDescription>
        </ResponsiveDialogHeader>
        <div className={POP_BODY}>
          <p className="text-[3.5rem] leading-none font-bold tracking-[-0.055em]">{money(remaining)}</p>
          <p className="mt-1 mb-2 text-[0.9375rem] text-muted-foreground">
            {coming.length && last ? `left on ${loan.title}, the last one on ${day(last.due)}` : `left on ${loan.title}`}
          </p>
          {[...coming, ...rows.filter((r) => r.n <= paidCount).reverse()].map((r) => {
            const paid = r.n <= paidCount;
            const note = paid ? "Paid" : r.n === paidCount + 1 ? "Next" : r.n === rows.length ? "Last one" : "";
            return (
              <Row
                key={r.n}
                icon={paid ? Check : Calendar}
                title={day(r.due)}
                sub={[note, r.interest > 0 ? `${money(r.interest)} interest, ${money(r.balance)} left` : ""].filter(Boolean).join(". ")}
                value={money(r.payment)}
                data-cy="schedule-row"
                data-paid={paid}
                data-date={r.due}
              />
            );
          })}
        </div>
        <ResponsiveDialogFooter>
          <SaveButton type="button" icon={<Link2 aria-hidden="true" />} onClick={onLink} data-cy="schedule-link">Link payments</SaveButton>
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
