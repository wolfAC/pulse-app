"use client";

import { useState } from "react";
import { DEFAULT_PREFS } from "@/lib/prefs/types";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useDebts, useLoans, useOutlook, useRecurring } from "../hooks/queries";
import { DebtsSection } from "./finance-debts";
import { RecurringSection } from "./finance-recurring";
import { LoansSection } from "./loan-card";
import { DebtOverview, ForecastSection } from "./forecast-card";

/** The Commitments tab: what is due and coming up, the loans, the money owed between people, and what lies ahead. */
export function CommitmentsScreen({ currentEmail }: { currentEmail: string }) {
  const currency = usePrefs((p) => p.currency).data ?? DEFAULT_PREFS.currency;
  const { recurring } = useRecurring(currentEmail);
  const { loans } = useLoans(currentEmail);
  const { debts } = useDebts(currentEmail);
  const [horizon, setHorizon] = useState(6);
  const outlook = useOutlook(currentEmail, horizon);
  const nothing = recurring.length === 0 && loans.length === 0 && debts.length === 0;

  return (
    <div data-cy="recurring-section" className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-11 lg:[column-span:all]">
      <div>
        <RecurringSection currentEmail={currentEmail} currency={currency} />
        {!nothing && <DebtOverview outlook={outlook} currency={currency} />}
      </div>
      <div>
        <LoansSection currentEmail={currentEmail} currency={currency} />
        <DebtsSection currentEmail={currentEmail} currency={currency} />
        {!nothing && <ForecastSection currentEmail={currentEmail} outlook={outlook} currency={currency} horizon={horizon} onHorizonChange={setHorizon} />}
      </div>
    </div>
  );
}
