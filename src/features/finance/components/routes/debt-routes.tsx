"use client";

/** The sheets of the money-owed section, one per route (see commitment-routes.tsx). */
import { useCloseRoute } from "@/hooks/use-close-route";
import { useRouter } from "next/navigation";
import type { DebtFormValues } from "@/lib/validation/schemas/finance.schema";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useRouteId } from "@/hooks/useEditParam";
import { toast } from "@/hooks/use-toast";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { useAddDebt, useLinkDebtPayments, useRecordDebtPayment, useSetDebtOrigin } from "../../hooks/mutations";
import { useDebtLinkCandidates, useDebts } from "../../hooks/queries";
import { debtState } from "../../utils/debts";
import { formatMoney } from "../../utils/money";
import { DebtDialog, RecordDebtPaymentDialog } from "../debt-dialogs";
import { LinkPaymentsDialog } from "../link-payments-dialog";

const errorText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function useDebtMoney() {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  return { currency, money: (n: number) => formatMoney(n, currency) };
}

/** Add money lent to someone, or borrowed from them. */
export function DebtAddRoute({ direction }: { direction: "owed_to_me" | "i_owe" }) {
  const router = useRouter();
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const { money } = useDebtMoney();
  const addDebt = useAddDebt();

  const handleAdd = async (data: DebtFormValues) => {
    try {
      const created = await addDebt.mutateAsync({
        userEmail: currentEmail,
        person: data.person,
        direction: data.direction,
        amount: data.amount,
        reason: data.reason || undefined,
        date: data.date,
      });
      toast({ title: "Added", description: `${data.person}: ${money(data.amount)} ${data.direction === "owed_to_me" ? "owed to you" : "owed by you"}.` });
      return created;
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  return (
    <DebtDialog
      open
      defaultDirection={direction}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onSave={handleAdd}
      onPickOrigin={(id) => router.replace(`/finance/debt/origin/${id}`)}
    />
  );
}

/** Record a payment someone made to you, or you made to them. */
export function DebtPayRoute() {
  const router = useRouter();
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { money } = useDebtMoney();
  const { debts, settled } = useDebts(currentEmail);
  const recordPayment = useRecordDebtPayment();
  const debt = debts.find((d) => d.id === id) ?? null;

  const handleRecord = async (target: NonNullable<typeof debt>, v: { amount: number; date: string }) => {
    try {
      await recordPayment.mutateAsync({ debtId: target.id, amount: v.amount, date: v.date });
      toast({ title: "Payment recorded", description: `${target.person}: ${money(v.amount)} ${target.direction === "owed_to_me" ? "received" : "paid"} and counted.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not record the payment", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  return (
    <RecordDebtPaymentDialog
      debt={debt}
      remaining={debt ? debtState(debt, settled[debt.id] ?? 0).remaining : 0}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onConfirm={handleRecord}
      onPickSaved={(target) => router.replace(`/finance/debt/link/${target.id}`)}
    />
  );
}

/**
 * Tick the saved payments that belong to a debt. `settlement` links payments that paid it back;
 * `origin` links the one payment that started it.
 */
export function DebtLinkRoute({ role }: { role: "settlement" | "origin" }) {
  const close = useCloseRoute();
  const currentEmail = useCurrentEmail();
  const id = useRouteId();
  const { currency, money } = useDebtMoney();
  const { debts } = useDebts(currentEmail);
  const debt = debts.find((d) => d.id === id) ?? null;
  const { candidates, isLoading } = useDebtLinkCandidates(debt?.id ?? null, role);
  const linkPayments = useLinkDebtPayments();
  const setOrigin = useSetDebtOrigin();

  const handleLink = async (target: NonNullable<typeof debt>, txIds: string[]) => {
    try {
      if (role === "origin") {
        if (txIds.length !== 1) throw new Error("Pick the one payment that started this.");
        await setOrigin.mutateAsync({ debtId: target.id, txId: txIds[0] });
        toast({ title: "Payment linked", description: "It no longer counts as spending or income in the net figures." });
        return;
      }
      const r = await linkPayments.mutateAsync({ debtId: target.id, txIds });
      toast({ title: r.linked === 1 ? "1 payment linked" : `${r.linked} payments linked`, description: `${target.person}: ${money(r.amount)} now counts.` });
    } catch (e) {
      toast({ variant: "destructive", title: "Could not link the payments", description: errorText(e, "Something went wrong.") });
      throw e;
    }
  };

  const description =
    role === "origin"
      ? "Tick the one payment that started this. It stops counting as spending (or income) in the net figures, because it is only money passed along."
      : debt
        ? `These saved payments look like ones ${debt.direction === "owed_to_me" ? "from" : "to"} ${debt.person}. Ticked ones count ${debt.direction === "owed_to_me" ? "as paid back to you" : "towards what you owe"}.`
        : undefined;

  return (
    <LinkPaymentsDialog
      subject={debt ? { ...debt, title: debt.person } : null}
      candidates={candidates}
      isLoading={isLoading}
      currency={currency}
      plates={role === "origin" ? "pale-navy" : "blue-pale"}
      question={role === "origin" ? "Which payment started it?" : `Which ones are ${debt?.direction === "i_owe" ? "to" : "from"} ${debt?.person}?`}
      description={description}
      emptyText={
        role === "origin"
          ? "No unlinked payments in the last 12 months mention this person."
          : "No unlinked payments in the last 12 months mention this person. You can record one with the button on the card."
      }
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onConfirm={handleLink}
    />
  );
}
