"use client";

import { CreditCard, Download, Lock, Pencil, Trash2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row, Stat } from "@/components/ui/plate-parts";
import type { Transaction } from "@/db/entities";
import { useDeleteTransaction } from "@/features/finance/hooks/mutations";
import { useDebts } from "@/features/finance/hooks/queries";
import { getCategoryIcon } from "@/features/finance/utils";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { useOpenPremiumModal } from "@/features/premium/hooks/usePremiumModal";
import { toast } from "@/hooks/use-toast";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { capitalizeFirst } from "@/lib/utils";
import { formatINR as money } from "@/utils/formatters";
import { ConfirmDelete, DetailPop } from "./detail-pop";
import { errorText, monthName } from "./finance-format";

const titleOf = (tx: Transaction) => capitalizeFirst(tx.counterParty || tx.note || tx.category);
const signed = (tx: Transaction) => `${tx.type === "income" ? "+" : "−"}${money(tx.amount)}`;
type When = Transaction["transactionDate"];
/** Empty for an entry that was given a day only. */
const clock = (at: When) => {
  const d = new Date(at);
  const dayOnly = d.getTime() % 86_400_000 === 0 || d.getHours() + d.getMinutes() === 0;
  return dayOnly ? "" : d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};
const date = (at: When) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** 0 today, 1 yesterday, 2 anything else. */
function dayGroup(at: When) {
  const d = new Date(at).toDateString();
  const day = new Date();
  if (d === day.toDateString()) return 0;
  day.setDate(day.getDate() - 1);
  return d === day.toDateString() ? 1 : 2;
}

interface TransactionsSectionProps {
  currentEmail: string;
  month: string;
  /** What the filters leave. */
  transactions: Transaction[];
  /** Whether there is any transaction at all. */
  hasData: boolean;
  onAddTransaction: () => void;
  onImportTransaction: () => void;
}

export function TransactionsSection({ currentEmail, month, transactions, hasData, onAddTransaction, onImportTransaction }: TransactionsSectionProps) {
  const router = useRouter();
  const upgrade = useOpenPremiumModal();
  const deleteTransaction = useDeleteTransaction();
  const { debts } = useDebts(currentEmail);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // What others already owe on each expense you paid (a split), so rows can say so.
  const sharedByExpense = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of debts) {
      if (d.direction !== "owed_to_me" || !d.expenseId || d.writtenOff) continue;
      out.set(d.expenseId, (out.get(d.expenseId) ?? 0) + d.amount);
    }
    return out;
  }, [debts]);

  if (transactions.length === 0) {
    const importButton = (locked: boolean) => (
      <Button variant="outline" onClick={locked ? upgrade : onImportTransaction} data-cy={locked ? "transactions-import-locked" : "transactions-import-button"} aria-label={locked ? "Import statement. A Pro feature: upgrade to unlock." : undefined}>
        {locked ? <Lock aria-hidden="true" className="size-4" /> : <Download aria-hidden="true" className="size-4" />}
        Import statement
      </Button>
    );
    return (
      <EmptyState
        icon={CreditCard}
        title={hasData ? "No transactions found" : "No transactions yet"}
        description={
          hasData
            ? `No transactions found for ${monthName(month)} ${month.slice(0, 4)}. Adjust filters or add a new transaction to your history.`
            : "Add your first transaction, or import a bank statement to fill your history in one go."
        }
        action={{ label: "Add transaction", onClick: onAddTransaction }}
        secondary={<FeatureGate feature={PREMIUM_FEATURES.PDF_IMPORT} fallback={importButton(true)}>{importButton(false)}</FeatureGate>}
      />
    );
  }

  const sorted = [...transactions].sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());
  const groups = ["Today", "Yesterday", "Earlier"].map((title, i) => ({ title, list: sorted.filter((t) => dayGroup(t.transactionDate) === i) })).filter((g) => g.list.length > 0);
  const total = (type: Transaction["type"]) => transactions.filter((t) => t.type === type).reduce((sum, t) => sum + t.amount, 0);
  const income = total("income");
  const expenses = total("expense");
  const open = transactions.find((t) => t.id === openId);
  const deleting = transactions.find((t) => t.id === deletingId);

  const handleDelete = async (id: string) => {
    try {
      await deleteTransaction.mutateAsync(id);
      toast({ title: "Transaction deleted", description: "The transaction has been removed." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete transaction", description: errorText(error) });
    }
  };

  return (
    <>
      {groups.map((group, i) => (
        <Block
          key={group.title}
          title={groups.length === 1 && group.title === "Earlier" ? monthName(month) : group.title}
          action={
            i === 0 && (
              <FeatureGate
                feature={PREMIUM_FEATURES.PDF_IMPORT}
                fallback={
                  <Button variant="ghost" size="icon" aria-label="Import statement. A Pro feature: upgrade to unlock." data-cy="transactions-import-locked" onClick={upgrade}>
                    <Lock aria-hidden="true" className="size-5" />
                  </Button>
                }
              >
                <Button variant="ghost" size="icon" aria-label="Import statement" data-cy="transactions-import-button" onClick={onImportTransaction}>
                  <Download aria-hidden="true" className="size-5" />
                </Button>
              </FeatureGate>
            )
          }
        >
          {group.list.map((tx) => (
            <Row
              key={tx.id}
              data-cy="transaction-item"
              icon={getCategoryIcon(tx.category).icon}
              title={titleOf(tx)}
              sub={
                <>
                  {[tx.category, group.title === "Earlier" ? date(tx.transactionDate) : clock(tx.transactionDate)].filter(Boolean).join(", ")}
                  {sharedByExpense.has(tx.id) && <span data-cy="transaction-shared">, others owe {money(sharedByExpense.get(tx.id) ?? 0)}</span>}
                </>
              }
              value={signed(tx)}
              onOpen={() => setOpenId(tx.id)}
              openCy="transaction-open"
            />
          ))}
        </Block>
      ))}
      <Block title={`${monthName(month)} in total`} data-cy="summary-strip">
        <Stat label="Income" value={money(income)} />
        <Stat label="Expenses" value={money(expenses)} />
        <Stat label="Net" value={`${income >= expenses ? "+" : "−"}${money(Math.abs(income - expenses))}`} />
      </Block>

      {open && (
        <DetailPop
          cy="transaction-detail"
          title={titleOf(open)}
          amount={signed(open)}
          when={[["Today", "Yesterday"][dayGroup(open.transactionDate)] ?? date(open.transactionDate), clock(open.transactionDate)].filter(Boolean).join(" at ")}
          onClose={() => setOpenId(null)}
          facts={[
            { label: "Category", value: open.category },
            !!open.counterParty && { label: open.type === "income" ? "From" : "Paid to", value: open.counterParty },
            !!open.note && open.note !== open.counterParty && { label: "Note", value: open.note },
            sharedByExpense.has(open.id) && { label: "Others owe", value: money(sharedByExpense.get(open.id) ?? 0) },
          ]}
          actions={[
            { label: "Edit", icon: Pencil, cy: "transaction-edit-button", onClick: () => { setOpenId(null); router.push(`/finance/transaction/edit/${open.id}`); } },
            open.type === "expense" && { label: "Split", icon: Users, cy: "transaction-split-button", onClick: () => { setOpenId(null); router.push(`/finance/transaction/split/${open.id}`); } },
            { label: "Delete", icon: Trash2, cy: "transaction-delete-button", danger: true, onClick: () => { setDeletingId(open.id); setOpenId(null); } },
          ]}
        />
      )}
      {deleting && (
        <ConfirmDelete
          name={titleOf(deleting)}
          description={`This ${money(deleting.amount)} ${deleting.category} ${deleting.type} is removed for good.`}
          cy="transaction-confirm-delete"
          onConfirm={() => void handleDelete(deleting.id)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </>
  );
}
