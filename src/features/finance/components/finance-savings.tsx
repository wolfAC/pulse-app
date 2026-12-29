"use client";

import { Pencil, PiggyBank, Plus, Target, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePop } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row } from "@/components/ui/plate-parts";
import { ICON_MAP } from "@/features/finance/constants";
import { fmt, fmtDate } from "@/features/finance/utils";
import { useDeleteSavingsGoal, useUpdateSavingsGoal } from "@/features/goals/hooks/mutations";
import { useSavingsGoals } from "@/features/goals/hooks/queries";
import { toast } from "@/hooks/use-toast";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { capitalizeFirst } from "@/lib/utils";
import { ConfirmDelete, DetailPop } from "./detail-pop";
import type { FinanceFilters } from "./finance-filter";
import { errorText } from "./finance-format";

export function SavingsSection({ currentEmail, filter }: { currentEmail: string; filter: FinanceFilters["goals"] }) {
  const router = useRouter();
  const updateSavingsGoal = useUpdateSavingsGoal();
  const deleteSavingsGoal = useDeleteSavingsGoal();
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const { goals } = useSavingsGoals({ userEmail: currentEmail });
  const [openId, setOpenId] = usePop("goal");
  const [deletingId, setDeletingId] = usePop("delete-goal", { tapOnly: true });
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState(0);

  const shown = goals.filter((g) => filter === "all" || (filter === "completed") === g.currentAmount >= g.targetAmount);
  const open = goals.find((g) => g.id === openId);
  const deleting = goals.find((g) => g.id === deletingId);
  const saved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const target = goals.reduce((sum, g) => sum + g.targetAmount, 0);

  const close = () => {
    setOpenId(null);
    setAdding(false);
    setAmount(0);
  };

  const handleContribution = async () => {
    if (!open || amount <= 0) return;
    try {
      await updateSavingsGoal.mutateAsync({ id: open.id, updates: { currentAmount: open.currentAmount + amount } });
      toast({ title: "Contribution added", description: "Your savings goal has been updated." });
      setAdding(false);
      setAmount(0);
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to add contribution", description: errorText(error) });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSavingsGoal.mutateAsync(id);
      toast({ title: "Savings goal deleted", description: "The savings goal has been removed." });
    } catch (error) {
      toast({ variant: "destructive", title: "Failed to delete savings goal", description: errorText(error) });
    }
  };

  if (goals.length === 0) {
    return (
      <div data-cy="savings-section">
        <EmptyState
          className="max-lg:pt-4"
          icon={PiggyBank}
          title="No savings goals yet"
          description="Put money aside for something."
          action={{ label: "Add savings goal", onClick: () => router.push("/finance/savings/add"), dataCy: "savings-add" }}
        />
      </div>
    );
  }

  return (
    <Block
      title="Savings goals"
      data-cy="savings-section"
      action={
        <Button variant="ghost" size="icon" aria-label="Add savings goal" data-cy="savings-add" onClick={() => router.push("/finance/savings/add")}>
          <Plus aria-hidden="true" className="size-5" />
        </Button>
      }
    >
      <p className="pb-1 text-[0.9375rem] text-muted-foreground" data-cy="savings-summary">
          {fmt(saved)} saved of {fmt(target)}, {goals.filter((g) => g.currentAmount >= g.targetAmount).length} of {goals.length} done
        </p>
      {shown.length === 0 && <p className="py-2 text-muted-foreground">No goals match the current filter.</p>}
      {shown.map((goal) => {
        const done = goal.currentAmount >= goal.targetAmount;
        const title = capitalizeFirst(goal.title);
        return (
          <Row
            key={goal.id}
            data-cy="savings-card"
            icon={ICON_MAP[goal.icon ?? "Target"] ?? Target}
            title={title}
            sub={done ? "Goal achieved" : `${fmt(goal.targetAmount - goal.currentAmount)} to go`}
            value={fmt(goal.currentAmount)}
            valueSub={`of ${fmt(goal.targetAmount)}`}
            level={goal.targetAmount > 0 ? goal.currentAmount / goal.targetAmount : 0}
            onOpen={() => setOpenId(goal.id)}
            openLabel={`Open ${title}`}
          />
        );
      })}

      {open && (
        <DetailPop
          cy="savings-detail"
          title={capitalizeFirst(open.title)}
          amount={fmt(open.currentAmount)}
          when={`saved of ${fmt(open.targetAmount)}`}
          onClose={close}
          facts={[
            { label: "Saved", value: `${Math.min(100, Math.round((open.currentAmount / open.targetAmount) * 100) || 0)}%`, cy: "savings-percent" },
            { label: "Still to go", value: fmt(Math.max(0, open.targetAmount - open.currentAmount)) },
            !!open.deadline && { label: "By", value: fmtDate(open.deadline) },
          ]}
          actions={[
            open.currentAmount < open.targetAmount && !adding && { label: "Add money", icon: Plus, cy: "savings-open-contribution-button", onClick: () => setAdding(true) },
            { label: "Edit", icon: Pencil, cy: "savings-edit-button", onClick: () => { router.replace(`/finance/savings/edit/${open.id}`); } },
            { label: "Delete", icon: Trash2, cy: "savings-delete-button", danger: true, onClick: () => { setDeletingId(open.id); close(); } },
          ]}
        >
          {adding && (
            <div className="mt-4 flex items-center gap-2">
              <CurrencyInput data-cy="savings-contribution-input" value={amount} onValueChange={setAmount} currency={currency} placeholder="Amount" containerClassName="flex-1" />
              <Button size="sm" data-cy="savings-contribution-add-button" onClick={() => void handleContribution()}>Add</Button>
              <Button size="sm" variant="ghost" data-cy="savings-contribution-cancel-button" onClick={() => { setAdding(false); setAmount(0); }}>Cancel</Button>
            </div>
          )}
        </DetailPop>
      )}
      {deleting && (
        <ConfirmDelete
          name={capitalizeFirst(deleting.title)}
          description="Its progress is removed for good."
          cy="savings-confirm-delete"
          onConfirm={() => void handleDelete(deleting.id)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </Block>
  );
}
