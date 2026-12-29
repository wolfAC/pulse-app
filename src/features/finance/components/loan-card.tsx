"use client";

import { Landmark, Link2, ListOrdered, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Block, Row } from "@/components/ui/plate-parts";
import type { Loan } from "@/db/types";
import { toast } from "@/hooks/use-toast";
import { useDeleteLoan } from "../hooks/mutations";
import { useLoans } from "../hooks/queries";
import { loanProgress, type LoanShape } from "../utils/loan";
import { formatMoney } from "../utils/money";
import { ConfirmDelete, DetailPop } from "./detail-pop";
import { dayMonth, errorText, fullDate } from "./finance-format";

export const shapeOf = (loan: Loan): LoanShape => loan;

/** Every loan as one row: how far along it is. The rest opens on tap. Figures are estimates from the schedule. */
export function LoansSection({ currentEmail, currency }: { currentEmail: string; currency: string }) {
  const router = useRouter();
  const { loans, paid } = useLoans(currentEmail);
  const deleteLoan = useDeleteLoan();
  const [openId, setOpenId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  if (loans.length === 0) return null;

  const money = (n: number) => formatMoney(n, currency);
  const progressOf = (loan: Loan) => loanProgress(shapeOf(loan), paid[loan.id] ?? { count: 0, amount: 0 });
  const open = loans.find((l) => l.id === openId);
  const p = open && progressOf(open);
  const deleting = loans.find((l) => l.id === deletingId);
  // Loans entered as "EMI and months left" carry no interest, so the interest figures are left out.
  const quick = open?.mode === "quick";

  const go = (href: string) => {
    setOpenId(null);
    router.push(href);
  };

  const handleDelete = async (loan: Loan) => {
    try {
      await deleteLoan.mutateAsync(loan.id);
      toast({ title: "Loan deleted", description: `${loan.title} and its reminder were removed.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete the loan", description: errorText(e) });
    }
  };

  return (
    <Block title="Loans and EMIs" data-cy="loans-section">
      {loans.map((loan) => {
        const lp = progressOf(loan);
        return (
          <Row
            key={loan.id}
            data-cy="loan-card"
            data-loan-title={loan.title}
            icon={Landmark}
            title={loan.title}
            sub={lp.closed ? "Closed, fully paid" : `${lp.paidCount} of ${loan.tenureMonths} paid${lp.nextEmiDate ? `, next on ${dayMonth(lp.nextEmiDate)}` : ""}`}
            value={money(loan.emiAmount)}
            level={lp.percentDone / 100}
            onOpen={() => setOpenId(loan.id)}
          />
        );
      })}

      {open && p && (
        <DetailPop
          cy="loan-detail"
          title={open.title}
          amount={money(p.remainingAmount)}
          when={<span data-cy="loan-next">{p.closed ? `Fully paid. Last EMI was due ${fullDate(p.payoffDate)}.` : `Remaining. Next EMI ${p.nextEmiDate ? fullDate(p.nextEmiDate) : "none"}, last EMI ${fullDate(p.payoffDate)}`}{p.extraPaid > 0 && `, ${money(p.extraPaid)} paid beyond the schedule`}</span>}
          onClose={() => setOpenId(null)}
          facts={[
            { label: "Status", value: p.closed ? "Closed" : "Active", cy: "loan-status" },
            { label: "Remaining", value: money(p.remainingAmount), cy: "loan-remaining" },
            { label: "EMI", value: money(open.emiAmount), cy: "loan-emi" },
            { label: "Paid", value: `${p.paidCount} of ${open.tenureMonths} EMIs paid`, cy: "loan-count" },
            { label: "Progress", value: `${p.percentDone}% done`, cy: "loan-percent" },
            { label: "Paid so far", value: money(p.paidAmount), cy: "loan-paid" },
            { label: "Total payable", value: money(p.totalPayable), cy: "loan-total" },
            quick && { label: "Instalments left", value: p.remainingInstalments, cy: "loan-left" },
            quick && { label: "Last EMI", value: fullDate(p.payoffDate), cy: "loan-last" },
            !quick && { label: "Interest (paid / total)", value: `${money(p.interestPaid)} / ${money(p.totalInterest)}`, cy: "loan-interest" },
            !quick && { label: "Still owed (est.)", value: money(p.outstandingPrincipal), cy: "loan-outstanding" },
            !!open.lender && { label: "Lender", value: open.lender },
            !quick && { label: "Rate", value: `${open.annualRatePct}% ${open.rateType === "flat" ? "flat" : "reducing"}` },
          ]}
          actions={[
            { label: "Instalments", icon: ListOrdered, cy: "loan-schedule-open", onClick: () => go(`/finance/loan/schedule/${open.id}`) },
            !open.customSchedule?.length && !p.closed && { label: "Link past payments", icon: Link2, cy: "loan-link-open", onClick: () => go(`/finance/loan/link/${open.id}`) },
            !p.closed && !!open.recurringId && { label: "Edit EMI", icon: Pencil, cy: "loan-emi-edit", onClick: () => go(`/finance/recurring/edit/${open.recurringId}`) },
            { label: "Delete", icon: Trash2, cy: "loan-delete", danger: true, onClick: () => { setDeletingId(open.id); setOpenId(null); } },
          ]}
        />
      )}
      {deleting && (
        <ConfirmDelete
          name={deleting.title}
          description="The loan and its monthly reminder are removed. EMIs you already recorded stay in your transactions."
          cy="loan-delete-confirm"
          onConfirm={() => void handleDelete(deleting)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </Block>
  );
}
