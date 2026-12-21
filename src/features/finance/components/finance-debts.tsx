"use client";

import { ArrowDown, ArrowUp, Check, HandCoins, Link2, Plus, Trash2, Undo2 } from "lucide-react";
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
import { Ring } from "@/components/ui/ring";
import type { Debt } from "@/db/types";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  useDeleteDebt,
  useWriteOffDebt,
} from "../hooks/mutations";
import { useDebts } from "../hooks/queries";
import { debtState } from "../utils/debts";
import { formatMoney } from "../utils/money";
import { AccordionSection } from "./commitments-accordion";
import { GroupLabel } from "./commitments-ui";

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
    <Card data-cy="debt-card" data-person={debt.person} data-status={st.status} className="card-tint gap-0 rounded-3xl py-0">
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-medium">{debt.person}</p>
            <p className="truncate text-xs text-muted-foreground">{[debt.reason, debt.date].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {st.status === "written_off" && <Badge variant="neutral" data-cy="debt-status">Written off</Badge>}
            {st.status === "settled" && (
              <Badge variant="success" data-cy="debt-status">
                <Check aria-hidden="true" />
                Settled
              </Badge>
            )}
            {!done &&
              (owed ? (
                <Badge variant="success" data-cy="debt-direction">
                  <ArrowDown aria-hidden="true" />
                  Owes you
                </Badge>
              ) : (
                <Badge variant="danger" data-cy="debt-direction">
                  <ArrowUp aria-hidden="true" />
                  You owe
                </Badge>
              ))}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-destructive"
                  aria-label={`Delete record for ${debt.person}`}
                  data-cy="debt-delete"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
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
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Ring value={st.percent} label={`${debt.person}, ${st.percent} percent ${owed ? "paid back" : "repaid"}`}>
            <b className="text-xl font-medium tabular-nums">{st.percent}%</b>
            <span className="text-xs text-muted-foreground">repaid</span>
          </Ring>
          <div className="min-w-0 flex-1 basis-32">
            <p className="text-sm text-muted-foreground">{done ? "Still owed" : owed ? "Still owed to you" : "Still to pay"}</p>
            <p
              className={cn("text-2xl font-medium tabular-nums", done ? "text-muted-foreground" : owed ? "text-success" : "text-destructive")}
              data-cy="debt-remaining"
            >
              {done ? "Nothing left" : `${money(st.remaining)} left`}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums" data-cy="debt-paid">
              {money(st.settled)} of {money(debt.amount)} {owed ? "paid back" : "repaid"}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2 sm:flex-col sm:items-stretch">
            {!done && (
              <Button className="gap-2" onClick={() => onRecord(debt)} data-cy="debt-record">
                <HandCoins aria-hidden="true" className="size-4" /> {owed ? "They paid" : "I paid"}
              </Button>
            )}
            <Button variant="outline" className="gap-2" onClick={() => onLink(debt)} data-cy="debt-link">
              <Link2 aria-hidden="true" className="size-4" /> Link payments
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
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
        </div>
      </CardContent>
    </Card>
  );
}

/** Money you lent, money you borrowed, and friends' shares of things you paid for. */
export function DebtsSection({ currentEmail, currency }: DebtsSectionProps) {
  const money = (n: number) => formatMoney(n, currency);
  const { debts, settled } = useDebts(currentEmail);
  const deleteDebt = useDeleteDebt();
  const writeOff = useWriteOffDebt();

  const router = useRouter();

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
      onRecord={(d) => router.push(`/finance/debt/pay/${d.id}`)}
      onLink={(d) => router.push(`/finance/debt/link/${d.id}`)}
      onLinkOrigin={(d) => router.push(`/finance/debt/origin/${d.id}`)}
      onWriteOff={handleWriteOff}
      onDelete={handleDelete}
    />
  );

  return (
    <AccordionSection
      id="debts"
      dataCy="debts-section"
      icon={HandCoins}
      tone="primary"
      title="Money owed"
      // With nothing recorded the empty state below explains it instead.
      summary={debts.length > 0 ? `Owed to you ${money(summary.owedToMe)} · You owe ${money(summary.iOwe)}` : "Nothing lent or borrowed"}
      summaryCy={debts.length > 0 ? "debts-summary" : undefined}
      action={
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="outline" className="rounded-full" data-cy="debt-add">
              <Plus aria-hidden="true" className="size-4" />
              <span className="sr-only">Add money owed</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => router.push("/finance/debt/lent/add")} data-cy="debt-add-owed">
              <ArrowDown aria-hidden="true" /> They owe me
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/finance/debt/borrowed/add")} data-cy="debt-add-owe">
              <ArrowUp aria-hidden="true" /> I owe them
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      }
    >
      {debts.length === 0 && (
        <EmptyState
          className="min-h-72 flex-1 py-6"
          icon={HandCoins}
          title="No money owed yet"
          description="Track money you lent or borrowed, and friends' shares of things you paid for. Payments you link to it count it down."
          action={{ label: "Add money owed", onClick: () => router.push("/finance/debt/lent/add"), dataCy: "debt-empty-add" }}
        />
      )}

      {owedToMe.length > 0 && (
        <div className="space-y-2" data-cy="owed-to-me">
          <GroupLabel>Owed to you</GroupLabel>
          <div className="grid gap-3 md:grid-cols-2">{order(owedToMe).map(card)}</div>
        </div>
      )}
      {iOwe.length > 0 && (
        <div className="space-y-2" data-cy="i-owe">
          <GroupLabel>You owe</GroupLabel>
          <div className="grid gap-3 md:grid-cols-2">{order(iOwe).map(card)}</div>
        </div>
      )}
    </AccordionSection>
  );
}
