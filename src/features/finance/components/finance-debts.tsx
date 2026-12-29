"use client";

import { ArrowDown, ArrowUp, HandCoins, Link2, Plus, ReceiptText, Trash2, Undo2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { usePop } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row } from "@/components/ui/plate-parts";
import type { Debt } from "@/db/types";
import { toast } from "@/hooks/use-toast";
import { useDeleteDebt, useWriteOffDebt } from "../hooks/mutations";
import { useDebts } from "../hooks/queries";
import { debtState } from "../utils/debts";
import { formatMoney } from "../utils/money";
import { ConfirmDelete, DetailPop } from "./detail-pop";
import { dayMonth, errorText } from "./finance-format";

const isDone = (status: string) => status === "settled" || status === "written_off";

/** Money you lent, money you borrowed, and friends' shares of things you paid for. */
export function DebtsSection({ currentEmail, currency }: { currentEmail: string; currency: string }) {
  const router = useRouter();
  const money = (n: number) => formatMoney(n, currency);
  const { debts, settled } = useDebts(currentEmail);
  const deleteDebt = useDeleteDebt();
  const writeOff = useWriteOffDebt();
  const [openId, setOpenId] = usePop("debt");
  const [deletingId, setDeletingId] = usePop("delete-debt", { tapOnly: true });

  const stateOf = (d: Debt) => debtState(d, settled[d.id] ?? 0);
  // What is still open in each direction (settled and written-off ones are left out).
  const left = (direction: Debt["direction"]) =>
    debts.filter((d) => d.direction === direction && !isDone(stateOf(d).status)).reduce((sum, d) => sum + stateOf(d).remaining, 0);
  const listed = (direction: Debt["direction"]) =>
    debts.filter((d) => d.direction === direction).sort((a, b) => Number(isDone(stateOf(a).status)) - Number(isDone(stateOf(b).status)));
  const owedToMe = listed("owed_to_me");
  const iOwe = listed("i_owe");

  const open = debts.find((d) => d.id === openId);
  const st = open && stateOf(open);
  const owed = open?.direction === "owed_to_me";
  const done = !!st && isDone(st.status);
  const deleting = debts.find((d) => d.id === deletingId);

  const go = (href: string) => {
    router.replace(href);
  };

  const handleWriteOff = async (debt: Debt, off: boolean) => {
    try {
      await writeOff.mutateAsync({ id: debt.id, off });
      toast({ title: off ? "Written off" : "Write-off undone", description: off ? `What is left of ${debt.person}'s will not be counted.` : `${debt.person}'s is open again.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not update", description: errorText(e) });
    }
  };

  const handleDelete = async (debt: Debt) => {
    try {
      await deleteDebt.mutateAsync(debt.id);
      toast({ title: "Deleted", description: `The record for ${debt.person} was removed.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete", description: errorText(e) });
    }
  };

  const row = (d: Debt) => {
    const s = stateOf(d);
    const mine = d.direction === "owed_to_me";
    return (
      <Row
        key={d.id}
        data-cy="debt-card"
        data-person={d.person}
        data-status={s.status}
        icon={mine ? ArrowDown : ArrowUp}
        title={mine ? `${d.person} owes you` : `You owe ${d.person}`}
        done={isDone(s.status)}
        sub={s.status === "settled" ? "Settled" : s.status === "written_off" ? "Written off" : [d.reason, `since ${dayMonth(d.date)}`].filter(Boolean).join(", ")}
        value={money(isDone(s.status) ? 0 : s.remaining)}
        onOpen={() => setOpenId(d.id)}
      />
    );
  };

  const nothing = debts.length === 0;
  const add = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {nothing ? (
          <Button size="lg" className="w-full max-w-72" icon={<Plus aria-hidden="true" />} data-cy="debt-add">Add money owed</Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label="Add money owed" data-cy="debt-add">
            <Plus aria-hidden="true" className="size-5" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={nothing ? "start" : "end"}>
        <DropdownMenuItem onSelect={() => router.push("/finance/debt/lent/add")} data-cy="debt-add-owed">
          <ArrowDown aria-hidden="true" /> They owe me
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/finance/debt/borrowed/add")} data-cy="debt-add-owe">
          <ArrowUp aria-hidden="true" /> I owe them
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (nothing) {
    return (
      <div data-cy="debts-section">
        <EmptyState className="max-lg:pt-4" icon={HandCoins} title="No money owed yet" description="Money you lent or borrowed." secondary={add} />
      </div>
    );
  }

  return (
    <Block
      title="Money owed"
      data-cy="debts-section"
      action={add}
    >
      <p className="pb-1 text-[0.9375rem] text-muted-foreground" data-cy="debts-summary">
        Owed to you {money(left("owed_to_me"))}, you owe {money(left("i_owe"))}
      </p>
      {owedToMe.length > 0 && <div data-cy="owed-to-me">{owedToMe.map(row)}</div>}
      {iOwe.length > 0 && <div data-cy="i-owe">{iOwe.map(row)}</div>}

      {open && st && (
        <DetailPop
          cy="debt-detail"
          title={open.person}
          amount={money(done ? 0 : st.remaining)}
          when={[open.reason, dayMonth(open.date)].filter(Boolean).join(", ")}
          onClose={() => setOpenId(null)}
          facts={[
            st.status === "settled" && { label: "Status", value: "Settled", cy: "debt-status" },
            st.status === "written_off" && { label: "Status", value: "Written off", cy: "debt-status" },
            !done && { label: "Direction", value: owed ? "Owes you" : "You owe", cy: "debt-direction" },
            { label: done ? "Still owed" : owed ? "Still owed to you" : "Still to pay", value: done ? "Nothing left" : `${money(st.remaining)} left`, cy: "debt-remaining" },
            { label: owed ? "Paid back" : "Repaid", value: `${money(st.settled)} of ${money(open.amount)}, ${st.percent}%`, cy: "debt-paid" },
          ]}
          actions={[
            !done && { label: owed ? "They paid" : "I paid", icon: HandCoins, cy: "debt-record", onClick: () => go(`/finance/debt/pay/${open.id}`) },
            { label: "Link payments", icon: Link2, cy: "debt-link", onClick: () => go(`/finance/debt/link/${open.id}`) },
            !open.originTxId && !open.expenseId && { label: owed ? "Link the payment I made" : "Link the payment I got", icon: ReceiptText, cy: "debt-link-origin", onClick: () => go(`/finance/debt/origin/${open.id}`) },
            !open.writtenOff && !done && { label: "Write off", icon: XCircle, cy: "debt-writeoff", onClick: () => void handleWriteOff(open, true) },
            !!open.writtenOff && { label: "Undo write-off", icon: Undo2, cy: "debt-undo-writeoff", onClick: () => void handleWriteOff(open, false) },
            { label: "Delete", icon: Trash2, cy: "debt-delete", danger: true, onClick: () => { setDeletingId(open.id); setOpenId(null); } },
          ]}
        />
      )}
      {deleting && (
        <ConfirmDelete
          name={`this record for ${deleting.person}`}
          description="The record is removed. Payments you already saved stay in your transactions."
          cy="debt-delete-confirm"
          onConfirm={() => void handleDelete(deleting)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </Block>
  );
}
