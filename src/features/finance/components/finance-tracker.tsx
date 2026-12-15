"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useEmptyStateVisible } from "@/hooks/useEmptyStateVisible";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { CalendarClock, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { BudgetsOverview } from "./finance-overview";
import { SavingsSection } from "./finance-savings";
import { TransactionsSection } from "./finance-transaction";
import { StatementImportDialog } from "./statement-import-dialog";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import BudgetAnalytics from "./finance-analytics";
import { useBudgets, useDueRecurring } from "@/features/finance/hooks/queries";
import { RecurringSection } from "./finance-recurring";
import { useImportTransactions } from "@/features/finance/hooks/mutations";
import type { Transaction } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { FinanceTrackerSkeleton } from "./finance-tracker-skeleton";

export function FinanceTracker() {
  const { isMobile } = useMobileContext();
  // The empty state has its own add button, so skip the FAB while it shows.
  const hasEmptyState = useEmptyStateVisible();
  const currentEmail = useCurrentEmail();
  const [isLoading, startNavigation] = useTransition();

  const [activeTab, setActiveTab] = useState("overview");
  const [stDialogOpen, setStDialogOpen] = useState(false);
  const [recurringAddOpen, setRecurringAddOpen] = useState(false);
  const { due } = useDueRecurring(currentEmail);

  const { isLoading: dataLoading } = useBudgets({ userEmail: currentEmail });
  const importTransactions = useImportTransactions();

  const router = useRouter();

  if (dataLoading) return <FinanceTrackerSkeleton />;

  const handleImportTransactions = async (transactions: Transaction[]) => {
    try {
      await importTransactions.mutateAsync(transactions);
      toast({
        title: "Statement imported",
        description: `${transactions.length} transactions were added.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Import failed",
        description: error instanceof Error ? error.message : "Could not save the imported transactions.",
      });
      throw error;
    }
  };

  const handleAdd = () => {
    if (activeTab === "recurring") {
      setRecurringAddOpen(true);
      return;
    }
    const href =
      activeTab === "overview"
        ? "/finance/budget/add"
        : activeTab === "savings"
          ? "/finance/savings/add"
          : "/finance/transaction/add";
    startNavigation(() => router.push(href));
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Finance Tracker"
          description="Manage your budgets, transactions and savings"
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          <div data-cy="finance-tabs" className="min-w-0 flex-1 lg:flex-none">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
              tabs={[
                { value: "overview", label: "Budgets" },
                { value: "savings", label: "Savings" },
                { value: "transactions", label: "Transactions" },
                { value: "recurring", label: "Commitments" },
                { value: "analytics", label: "Analytics" },
              ]}
            />
          </div>
          {isMobile === false && (
            <Button
              onClick={handleAdd}
              disabled={isLoading || activeTab === "analytics"}
              className="gap-2 min-w-35"
              data-cy="finance-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus aria-hidden="true" className="size-4" />
                  Add New
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {due.length > 0 && activeTab !== "recurring" && (
        <button
          type="button"
          onClick={() => setActiveTab("recurring")}
          className="mx-4 lg:mx-6 mb-3 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-left text-sm"
          data-cy="due-banner"
        >
          <CalendarClock aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span className="flex-1">
            {due.length === 1 ? `${due[0].title} is due` : `${due.length} payments are due`}
          </span>
          <span className="font-medium text-primary">Review</span>
        </button>
      )}

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-dock" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={setActiveTab}
          tabs={[
            { value: "overview", label: "Budgets" },
            { value: "savings", label: "Savings" },
            { value: "transactions", label: "Transactions" },
            { value: "recurring", label: "Commitments" },
            { value: "analytics", label: "Analytics" },
          ]}
        >
          <div className="size-full overflow-hidden">
            <BudgetsOverview
              viewMode="grid"
              currentEmail={currentEmail}
              onAddBudget={() => router.push("/finance/budget/add")}
            />
          </div>
          <div className="size-full overflow-hidden">
            <SavingsSection
              viewMode="grid"
              currentEmail={currentEmail}
              onAddSavingsGoal={handleAdd}
            />
          </div>
          <div className="size-full overflow-hidden">
            <TransactionsSection
              viewMode="grid"
              currentEmail={currentEmail}
              onImportTransaction={() => setStDialogOpen(true)}
              onAddTransaction={handleAdd}
            />
          </div>
          <div className="size-full overflow-hidden">
            <RecurringSection
              currentEmail={currentEmail}
              addOpen={recurringAddOpen}
              onAddOpenChange={setRecurringAddOpen}
            />
          </div>
          <div className="size-full overflow-y-auto no-scrollbar">
            <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
              <BudgetAnalytics currentEmail={currentEmail} />
            </FeatureGate>
          </div>
        </TabbedCarousel>
      </div>

      <StatementImportDialog
        open={stDialogOpen}
        onOpenChange={setStDialogOpen}
        currentEmail={currentEmail}
        onImport={handleImportTransactions}
      />

      {/* FAB — mobile only, not on the read-only Analytics tab */}
      {isMobile === true && activeTab !== "analytics" && !hasEmptyState && (
        <Button
          onClick={handleAdd}
          disabled={isLoading}
          size="icon"
          data-cy="finance-fab-button"
          className="fixed fab-above-dock right-4 size-14 rounded-2xl shadow-float z-50 [&_svg]:size-6"
          aria-label="Create goal"
        >
          {isLoading ? (
            <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus aria-hidden="true" className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
