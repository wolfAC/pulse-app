"use client";

import { useMemo, useState } from "react";
import { useDebts, useLoans, useOutlook, useRecurring } from "../hooks/queries";
import { dueItems, todayLocal } from "../utils/recurrence";
import { CommitmentsAccordion } from "./commitments-accordion";
import { RecurringSection } from "./finance-recurring";
import { SavingsSection } from "./finance-savings";

/**
 * The Commitments tab: savings goals, what is due, what is still owed, the forecast, money owed
 * between people, and the recurring payments and loans, as an accordion where one section is open
 * at a time and fills the screen. It starts with everything closed, so the one-line summaries give
 * the whole picture at a glance.
 */
export function CommitmentsScreen({ currentEmail, onAddSavingsGoal }: { currentEmail: string; onAddSavingsGoal: () => void }) {
  const { recurring } = useRecurring(currentEmail);
  const { loans } = useLoans(currentEmail);
  const { debts } = useDebts(currentEmail);
  const [horizon, setHorizon] = useState(6);
  const outlook = useOutlook(currentEmail, horizon);
  const [chosen, setChosen] = useState<string | null>(null);

  const today = todayLocal();
  const due = useMemo(() => dueItems(recurring, today), [recurring, today]);
  const nothing = recurring.length === 0 && loans.length === 0 && debts.length === 0;

  // The sections that exist right now; the open one must be among them (the last due payment can be
  // posted, a loan deleted), otherwise the screen would show only closed rows.
  const available = [
    "savings",
    ...(due.length > 0 ? ["due"] : []),
    ...(!nothing ? ["outlook"] : []),
    "debts",
    "recurring",
  ];
  const open = chosen && available.includes(chosen) ? chosen : "";

  return (
    <CommitmentsAccordion value={open} onValueChange={(id) => setChosen(id || null)}>
      <SavingsSection viewMode="grid" currentEmail={currentEmail} onAddSavingsGoal={onAddSavingsGoal} />
      <RecurringSection currentEmail={currentEmail} outlook={outlook} horizon={horizon} onHorizonChange={setHorizon} />
    </CommitmentsAccordion>
  );
}
