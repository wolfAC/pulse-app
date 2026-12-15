"use client";

import { HandCoins, Link2, Plus, Trash2, Undo2 } from "lucide-react";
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
import { Progress } from "@/components/ui/progress";
import type { Debt } from "@/db/types";
import { toast } from "@/hooks/use-toast";
import type { DebtFormValues } from "@/lib/validation/schemas/finance.schema";
import {
  useAddDebt,
  useDeleteDebt,
  useLinkDebtPayments,
  useRecordDebtPayment,
  useSetDebtOrigin,
  useWriteOffDebt,
} from "../hooks/mutations";
import { useDebtLinkCandidates, useDebts } from "../hooks/queries";
import { debtState } from "../utils/debts";
import { formatMoney } from "../utils/money";
import { DebtDialog, RecordDebtPaymentDialog } from "./debt-dialogs";
import { LinkPaymentsDialog } from "./link-payments-dialog";

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

interface DebtsSectionProps {
  currentEmail: string;
  currency: string;
}

function DebtCard({
  debt,
  settled,
  currency,
  onRecord,
  onLink,
  onLinkOrigin,
  onWriteOff,
  onDelete,
}: {
  debt: Debt;
  settled: number;
  currency: string;
  onRecord: (d: Debt) => void;
  onLink: (d: Debt) => void;
  onLinkOrigin: (d: Debt) => void;
  onWriteOff: (d: Debt, off: boolean) => void;
  onDelete: (d: Debt) => void;
}) {
  const st = debtState(debt, settled);
  const owed = debt.direction === "owed_to_me";
  const money = (n: number) => formatMoney(n, currency);
  const done = st.status === "settled" || st.status === "written_off";

  return (
    <Card data-cy="debt-card" data-person={debt.person} data-status={st.status}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium truncate">{debt.person}</p>
            <p className="text-xs text-muted-foreground truncate">{[debt.reason, debt.date].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {st.status === "written_off" && <Badge variant="secondary" data-cy="debt-status">Written off</Badge>}
            {st.status === "settled" && <Badge variant="secondary" data-cy="debt-status">Settled</Badge>}
            {!done && <Badge variant={owed ? "default" : "outline"} data-cy="debt-direction">{owed ? "Owes you" : "You owe"}</Badge>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Progress value={st.percent} aria-label="Paid back" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span data-cy="debt-paid">{money(st.settled)} of {money(debt.amount)} {owed ? "paid back" : "repaid"}</span>
            <span data-cy="debt-remaining">{done ? "Nothing left" : `${money(st.remaining)} left`}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {!done && (
            <Button size="sm" className="gap-2" onClick={() => onRecord(debt)} data-cy="debt-record">
              <HandCoins aria-hidden="true" className="size-4" /> {owed ? "They paid" : "I paid"}
            </Button>
          )}
          <Button size="sm" variant="outline" className="gap-2" onClick={() => onLink(debt)} data-cy="debt-link">
            <Link2 aria-hidden="true" className="size-4" /> Link payments
          </Button>
          {!debt.originTxId && !debt.expenseId && (
            <Button size="sm" variant="outline" onClick={() => onLinkOrigin(debt)} data-cy="debt-link-origin">
              {owed ? "Link the payment I made" : "Link the payment I got"}
            </Button>
          )}
          {!debt.writtenOff && !done && (
            <Button size="sm" variant="ghost" onClick={() => onWriteOff(debt, true)} data-cy="debt-writeoff">
              Write off
            </Button>
          )}
          {debt.writtenOff && (
            <Button size="sm" variant="ghost" className="gap-2" onClick={() => onWriteOff(debt, false)} data-cy="debt-undo-writeoff">
              <Undo2 aria-hidden="true" className="size-4" /> Undo write-off
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="ghost" className="gap-2 text-destructive" data-cy="debt-delete">
                <Trash2 aria-hidden="true" className="size-4" /> Delete
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this record for {debt.person}?</AlertDialogTitle>
                <AlertDialogDescription>The record is removed. Payments you already saved stay in your transactions.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => onDelete(debt)} data-cy="debt-delete-confirm">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}

/** Money you lent, money you borrowed, and friends' shares of things you paid for. */
export function DebtsSection({ currentEmail, currency }: DebtsSectionProps) {
  const money = (n: number) => formatMoney(n, currency);
  const { debts, settled } = useDebts(currentEmail);
  const addDebt = useAddDebt();
  const deleteDebt = useDeleteDebt();
  const writeOff = useWriteOffDebt();
  const recordPayment = useRecordDebtPayment();
  const linkPayments = useLinkDebtPayments();
  const setOrigin = useSetDebtOrigin();

  const [addOpen, setAddOpen] = useState<null | "owed_to_me" | "i_owe">(null);
  const [recording, setRecording] = useState<Debt | null>(null);
  const [linking, setLinking] = useState<Debt | null>(null);
  const [linkingOrigin, setLinkingOrigin] = useState<Debt | null>(null);
  const settlementCandidates = useDebtLinkCandidates(linking?.id ?? null, "settlement");
  const originCandidates = useDebtLinkCandidates(linkingOrigin?.id ?? null, "origin");

  // What is still open in each direction (settled and written-off ones are left out).
  const summary = useMemo(() => {
    const open = (direction: Debt["direction"]) =>
      debts
        .filter((d) => d.direction === direction)
        .reduce((sum, d) => {
          const st = debtState(d, settled[d.id] ?? 0);
          return st.status === "settled" || st.status === "written_off" ? sum : sum + st.remaining;
        }, 0);
    return { owedToMe: open("owed_to_me"), iOwe: open("i_owe") };
  }, [debts, settled]);

  const owedToMe = debts.filter((d) => d.direction === "owed_to_me");
  const iOwe = debts.filter((d) => d.direction === "i_owe");
  const order = (list: Debt[]) =>
    [...list].sort((a, b) => {
      const sa = debtState(a, settled[a.id] ?? 0).status;
      const sb = debtState(b, settled[b.id] ?? 0).status;
      const doneA = sa === "settled" || sa === "written_off" ? 1 : 0;
      const doneB = sb === "settled" || sb === "written_off" ? 1 : 0;
      return doneA - doneB;
    });

  const handleAdd = async (data: DebtFormValues) => {
    try {
      await addDebt.mutateAsync({
        userEmail: currentEmail,
        person: data.person,
        direction: data.direction,
        amount: data.amount,
        reason: data.reason || undefined,
        date: data.date,
      });
      toast({ title: "Added", description: `${data.person}: ${money(data.amount)} ${data.direction === "owed_to_me" ? "owed to you" : "owed by you"}.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleRecord = async (debt: Debt, v: { amount: number; date: string }) => {
    try {
      await recordPayment.mutateAsync({ debtId: debt.id, amount: v.amount, date: v.date });
      toast({ title: "Payment recorded", description: `${debt.person}: ${money(v.amount)} ${debt.direction === "owed_to_me" ? "received" : "paid"} and counted.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not record the payment", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleLink = async (debt: Debt, txIds: string[]) => {
    try {
      const r = await linkPayments.mutateAsync({ debtId: debt.id, txIds });
      toast({ title: r.linked === 1 ? "1 payment linked" : `${r.linked} payments linked`, description: `${debt.person}: ${money(r.amount)} now counts.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not link the payments", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleLinkOrigin = async (debt: Debt, txIds: string[]) => {
    try {
      if (txIds.length !== 1) throw new Error("Pick the one payment that started this.");
      await setOrigin.mutateAsync({ debtId: debt.id, txId: txIds[0] });
      toast({ title: "Payment linked", description: "It no longer counts as spending or income in the net figures." });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not link the payment", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const handleWriteOff = async (debt: Debt, off: boolean) => {
    try {
      await writeOff.mutateAsync({ id: debt.id, off });
      toast({ title: off ? "Written off" : "Write-off undone", description: off ? `What is left of ${debt.person}'s will not be counted.` : `${debt.person}'s is open again.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not update", description: errorText(e, "Something went wrong.") });
    }
  };

  const handleDelete = async (debt: Debt) => {
    try {
      await deleteDebt.mutateAsync(debt.id);
      toast({ title: "Deleted", description: `The record for ${debt.person} was removed.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete", description: errorText(e, "Something went wrong.") });
    }
  };

  const card = (d: Debt) => (
    <DebtCard
      key={d.id}
      debt={d}
      settled={settled[d.id] ?? 0}
      currency={currency}
      onRecord={setRecording}
      onLink={setLinking}
      onLinkOrigin={setLinkingOrigin}
      onWriteOff={handleWriteOff}
      onDelete={handleDelete}
    />
  );

  return (
    <section aria-label="Money owed" className="space-y-3" data-cy="debts-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Money owed</h2>
          <p className="text-xs text-muted-foreground" data-cy="debts-summary">
            {debts.length === 0
              ? "Money you lent or borrowed, and friends' shares of things you paid for."
              : `Owed to you ${money(summary.owedToMe)} · You owe ${money(summary.iOwe)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2" onClick={() => setAddOpen("owed_to_me")} data-cy="debt-add-owed">
            <Plus aria-hidden="true" className="size-4" /> They owe me
          </Button>
          <Button size="sm" variant="outline" className="gap-2" onClick={() => setAddOpen("i_owe")} data-cy="debt-add-owe">
            <Plus aria-hidden="true" className="size-4" /> I owe them
          </Button>
        </div>
      </div>

      {owedToMe.length > 0 && (
        <div className="space-y-2" data-cy="owed-to-me">
          <h3 className="text-xs font-medium text-muted-foreground">Owed to you</h3>
          <div className="grid gap-3 md:grid-cols-2">{order(owedToMe).map(card)}</div>
        </div>
      )}
      {iOwe.length > 0 && (
        <div className="space-y-2" data-cy="i-owe">
          <h3 className="text-xs font-medium text-muted-foreground">You owe</h3>
          <div className="grid gap-3 md:grid-cols-2">{order(iOwe).map(card)}</div>
        </div>
      )}

      <DebtDialog open={addOpen !== null} defaultDirection={addOpen ?? "owed_to_me"} onOpenChange={(o) => !o && setAddOpen(null)} onSave={handleAdd} />
      <RecordDebtPaymentDialog
        debt={recording}
        remaining={recording ? debtState(recording, settled[recording.id] ?? 0).remaining : 0}
        onOpenChange={(o) => !o && setRecording(null)}
        onConfirm={handleRecord}
      />
      <LinkPaymentsDialog
        subject={linking ? { ...linking, title: linking.person } : null}
        candidates={settlementCandidates.candidates}
        isLoading={settlementCandidates.isLoading}
        currency={currency}
        description={linking ? `These saved payments look like ones ${linking.direction === "owed_to_me" ? "from" : "to"} ${linking.person}. Ticked ones count ${linking.direction === "owed_to_me" ? "as paid back to you" : "towards what you owe"}.` : undefined}
        emptyText="No unlinked payments in the last 12 months mention this person. You can record one with the button on the card."
        onOpenChange={(o) => !o && setLinking(null)}
        onConfirm={(s, ids) => handleLink(s, ids)}
      />
      <LinkPaymentsDialog
        subject={linkingOrigin ? { ...linkingOrigin, title: linkingOrigin.person } : null}
        candidates={originCandidates.candidates}
        isLoading={originCandidates.isLoading}
        currency={currency}
        description="Tick the one payment that started this. It stops counting as spending (or income) in the net figures, because it is only money passed along."
        emptyText="No unlinked payments in the last 12 months mention this person."
        onOpenChange={(o) => !o && setLinkingOrigin(null)}
        onConfirm={(s, ids) => handleLinkOrigin(s, ids)}
      />
    </section>
  );
}
