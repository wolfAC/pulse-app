"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { PlateScreen, type ScreenTab } from "@/components/layout/plate-screen";
import { Row } from "@/components/ui/plate-parts";
import { ScreenSkeleton } from "@/components/ui/screen-skeleton";
import { useBudgets, useDueRecurring, useTransactions } from "@/features/finance/hooks/queries";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { areaTab } from "@/lib/area-home";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { getLocalMonthKey } from "@/utils/date";
import BudgetAnalytics from "./finance-analytics";
import { CommitmentsScreen } from "./finance-commitments";
import { defaultFilters, FinanceFilter, type FinanceFilters } from "./finance-filter";
import { BudgetsOverview } from "./finance-overview";
import { RiskSection } from "./finance-risk";
import { TransactionsSection } from "./finance-transaction";
import { useTabLead } from "./use-finance-leads";

type Tab = "overview" | "transactions" | "recurring" | "analytics";

const TABS: readonly ScreenTab<Tab>[] = [
  { value: "overview", label: "Budgets" },
  { value: "transactions", label: "Transactions" },
  { value: "recurring", label: "Commitments" },
  { value: "analytics", label: "Analytics" },
];

const ADD: Record<Tab, { label: string; href: string }> = {
  overview: { label: "Add budget", href: "/finance/budget/add" },
  transactions: { label: "Add expense", href: "/finance/transaction/add" },
  // Recurring payments and savings goals are both added from here, so ask which one.
  recurring: { label: "Add commitment", href: "/finance/add" },
  analytics: { label: "Add expense", href: "/finance/transaction/add" },
};

export function FinanceTracker() {
  const currentEmail = useCurrentEmail();
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigate = (href: string) => startNavigation(() => router.push(href));
  const pathname = usePathname();
  const startTab = useSearchParams().get("tab") ?? areaTab(pathname);
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.value === startTab)?.value ?? "overview");
  const [filters, setFilters] = useState(defaultFilters);
  const changeFilters = (next: Partial<FinanceFilters>) => setFilters((f) => ({ ...f, ...next }));
  const { due } = useDueRecurring(currentEmail);
  const { isLoading } = useBudgets({ userEmail: currentEmail });
  const { transactions } = useTransactions({ userEmail: currentEmail, all: true });
  const { hasFeature } = usePremium();
  const lead = useTabLead(tab, filters.month, currentEmail);

  const categories = useMemo(() => [...new Set(transactions.map((t) => t.category))].sort(), [transactions]);
  const shown = useMemo(
    () =>
      transactions.filter(
        (t) =>
          getLocalMonthKey(new Date(t.transactionDate)) === filters.month &&
          (filters.type === "all" || t.type === filters.type) &&
          (filters.category === "all" || t.category === filters.category),
      ),
    [transactions, filters],
  );

  if (isLoading) return <ScreenSkeleton />;

  const safety = <RiskSection currentEmail={currentEmail} />;

  return (
    <PlateScreen
      lead={lead}
      tabs={TABS}
      value={tab}
      onValueChange={setTab}
      add={{ label: ADD[tab].label, onClick: () => navigate(ADD[tab].href), disabled: isNavigating, dataCy: "finance" }}
      tools={tab !== "recurring" && <FinanceFilter key={tab} tab={tab} filters={filters} onChange={changeFilters} categories={categories} count={shown.length} />}
    >
      {due.length > 0 && tab !== "recurring" && (
        <Row
          className="lg:[column-span:all]"
          title={due.length === 1 ? `${due[0].title} is due` : `${due.length} payments are due`}
          value="Review"
          onOpen={() => setTab("recurring")}
          openCy="due-banner"
        />
      )}
      {tab === "overview" && <BudgetsOverview currentEmail={currentEmail} filters={filters} onAddBudget={() => navigate("/finance/budget/add")} />}
      {tab === "transactions" && (
        <TransactionsSection
          currentEmail={currentEmail}
          month={filters.month}
          transactions={shown}
          hasData={transactions.length > 0}
          onAddTransaction={() => navigate("/finance/transaction/add")}
          onImportTransaction={() => navigate("/finance/import")}
        />
      )}
      {tab === "recurring" && <CommitmentsScreen currentEmail={currentEmail} />}
      {tab === "analytics" &&
        (hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS) ? (
          <BudgetAnalytics currentEmail={currentEmail} month={filters.month} safety={safety} />
        ) : (
          <>
            {safety}
            <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
              <BudgetAnalytics currentEmail={currentEmail} month={filters.month} />
            </FeatureGate>
          </>
        ))}
    </PlateScreen>
  );
}
