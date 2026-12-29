"use client";

import { ArrowDownLeft, Check, Landmark, Pencil, Plus, Repeat, SkipForward, SlidersHorizontal, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { usePop } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Block, Row } from "@/components/ui/plate-parts";
import type { RecurringTransaction } from "@/db/types";
import { getCategoryIcon } from "@/features/finance/utils";
import { toast } from "@/hooks/use-toast";
import { useDeleteRecurring, usePostRecurring, useSkipRecurring } from "../hooks/mutations";
import { useLoans, useRecurring } from "../hooks/queries";
import { formatMoney } from "../utils/money";
import { dueItems, dueLabel, FREQUENCY_LABELS, missedCount, todayLocal } from "../utils/recurrence";
import { ConfirmDelete, DetailPop } from "./detail-pop";
import { dayMonth, errorText } from "./finance-format";

/** What is due now and what is coming up. A loan's EMI is edited from its loan, so it is not listed twice. */
export function RecurringSection({ currentEmail, currency }: { currentEmail: string; currency: string }) {
  const router = useRouter();
  const money = (n: number) => formatMoney(n, currency);
  const { recurring } = useRecurring(currentEmail);
  const { loans } = useLoans(currentEmail);
  const deleteRecurring = useDeleteRecurring();
  const postRecurring = usePostRecurring();
  const skipRecurring = useSkipRecurring();
  const [openId, setOpenId] = usePop("payment");
  const [deletingId, setDeletingId] = usePop("delete-payment", { tapOnly: true });

  const today = todayLocal();
  const due = dueItems(recurring, today);
  const dueIds = new Set(due.map((d) => d.id));
  const loanRecurringIds = new Set(loans.map((l) => l.recurringId));
  const upcoming = recurring
    .filter((r) => !dueIds.has(r.id) && !loanRecurringIds.has(r.id))
    .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.nextDueDate.localeCompare(b.nextDueDate));
  const open = recurring.find((r) => r.id === openId);
  const openDue = !!open && dueIds.has(open.id);
  const deleting = recurring.find((r) => r.id === deletingId);
  const busy = postRecurring.isPending || skipRecurring.isPending;
  const iconOf = (r: RecurringTransaction) => (r.type === "income" ? ArrowDownLeft : getCategoryIcon(r.category).icon);

  const handlePost = async (item: RecurringTransaction) => {
    try {
      const result = await postRecurring.mutateAsync({ id: item.id, due: item.nextDueDate });
      toast({ title: "Payment recorded", description: `${item.title}: ${money(item.amount)} added to your transactions.` });
      if (result.loanClosed) toast({ title: "Loan fully paid", description: `That was the last EMI of ${item.title.replace(/ EMI$/, "")}.` });
      setOpenId(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Could not record the payment", description: errorText(e) });
    }
  };

  const handleSkip = async (item: RecurringTransaction) => {
    try {
      await skipRecurring.mutateAsync({ id: item.id, due: item.nextDueDate });
      toast({ title: "Skipped", description: `${item.title} for ${item.nextDueDate} was skipped. Nothing was recorded.` });
      setOpenId(null);
    } catch (e) {
      toast({ variant: "destructive", title: "Could not skip", description: errorText(e) });
    }
  };

  const handleDelete = async (item: RecurringTransaction) => {
    try {
      await deleteRecurring.mutateAsync(item.id);
      toast({ title: "Recurring payment deleted", description: `${item.title} was removed. Past transactions stay.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not delete", description: errorText(e) });
    }
  };

  const nothing = recurring.length === 0 && loans.length === 0;
  const add = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {nothing ? (
          <Button size="lg" className="w-full max-w-72" icon={<Plus aria-hidden="true" />} data-cy="commitments-add">Add payment</Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label="Add recurring payment or loan" data-cy="commitments-add">
            <Plus aria-hidden="true" className="size-5" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={nothing ? "start" : "end"}>
        <DropdownMenuItem onSelect={() => router.push("/finance/recurring/add")} data-cy="recurring-add">
          <Repeat aria-hidden="true" /> Recurring payment
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push("/finance/loan/add")} data-cy="loan-add">
          <Landmark aria-hidden="true" /> Loan
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (nothing) {
    return (
      <div data-cy="upcoming-section">
        <EmptyState icon={Repeat} title="No payments yet" description="Rent, EMIs, loans and subscriptions." secondary={add} />
      </div>
    );
  }

  return (
    <>
      {due.length > 0 && (
        <Block title="Due now" data-cy="due-section">
          {due.map((item) => {
            const missed = missedCount(item, today);
            return (
              <Row
                key={item.id}
                data-cy="due-row"
                data-title={item.title}
                icon={iconOf(item)}
                title={item.title}
                over
                sub={<span data-cy="due-label">{dueLabel(item.nextDueDate, today)}, {dayMonth(item.nextDueDate)}{missed > 1 && `, ${missed} due in total`}</span>}
                value={<span data-cy="due-amount">{money(item.amount)}</span>}
                onOpen={() => setOpenId(item.id)}
              />
            );
          })}
        </Block>
      )}

      <Block title="Payments" data-cy="upcoming-section" action={add}>
        {upcoming.map((item) => (
          <Row
            key={item.id}
            data-cy="recurring-row"
            data-title={item.title}
            icon={iconOf(item)}
            title={item.title}
            done={!item.isActive}
            sub={<span data-cy="recurring-next">{item.isActive ? `${dueLabel(item.nextDueDate, today)}, ${dayMonth(item.nextDueDate)}` : "Ended, no more payments"}</span>}
            value={`${item.type === "income" ? "+" : ""}${money(item.amount)}`}
            onOpen={() => setOpenId(item.id)}
          />
        ))}
      </Block>

      {open && (
        <DetailPop
          cy="recurring-detail"
          title={open.title}
          amount={money(open.amount)}
          when={open.isActive ? `${dueLabel(open.nextDueDate, today)}, ${dayMonth(open.nextDueDate)}` : "No more payments"}
          onClose={() => setOpenId(null)}
          facts={[
            { label: "Repeats", value: FREQUENCY_LABELS[open.frequency] },
            { label: "Category", value: open.category },
          ]}
          actions={[
            openDue && { label: "Post", icon: Check, cy: "recurring-post", disabled: busy, onClick: () => void handlePost(open) },
            openDue && { label: "Change", icon: SlidersHorizontal, cy: "recurring-post-edit", onClick: () => { router.replace(`/finance/recurring/post/${open.id}`); } },
            openDue && { label: "Skip", icon: SkipForward, cy: "recurring-skip", disabled: busy, onClick: () => void handleSkip(open) },
            { label: "Edit", icon: Pencil, cy: "recurring-edit", onClick: () => { router.replace(`/finance/recurring/edit/${open.id}`); } },
            { label: "Delete", icon: Trash2, cy: "recurring-delete", danger: true, onClick: () => { setDeletingId(open.id); setOpenId(null); } },
          ]}
        />
      )}
      {deleting && (
        <ConfirmDelete
          name={deleting.title}
          description="No more reminders. Payments you already recorded stay in your transactions."
          cy="recurring-delete-confirm"
          onConfirm={() => void handleDelete(deleting)}
          onClose={() => setDeletingId(null)}
        />
      )}
    </>
  );
}
