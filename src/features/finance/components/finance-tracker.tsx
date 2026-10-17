"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import { BudgetsOverview } from "./finance-overview";
import { SavingsSection } from "./finance-savings";
import { TransactionsSection } from "./finance-transaction";
import { StatementImportDialog } from "./statement-import-dialog";
import { ViewToggle } from "@/components/ui/view-toggle";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import BudgetAnalytics from "./finance-analytics";
import { useBudgets } from "@/features/finance/hooks/queries";
import { useImportTransactions } from "@/features/finance/hooks/mutations";
import type { Transaction } from "@/features/finance/types";
import { toast } from "@/hooks/use-toast";
import { FinanceTrackerSkeleton } from "./finance-tracker-skeleton";

export function FinanceTracker() {
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const [isLoading, startNavigation] = useTransition();

  const [activeTab, setActiveTab] = useState("overview");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [stDialogOpen, setStDialogOpen] = useState(false);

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
    const href =
      activeTab === "overview"
        ? "/finance/budget/add"
        : activeTab === "savings"
          ? "/finance/savings/add"
          : "/finance/transaction/add";
    startNavigation(() => router.push(href));
  };

  const addLabel =
    activeTab === "overview"
      ? "Add Budget"
      : activeTab === "savings"
        ? "Add Goal"
        : "Add Transaction";

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col">
        <div className="flex flex-col gap-4 px-4 pt-4 lg:px-6 lg:pt-6 sm:flex-row sm:items-center sm:justify-between">
          <PageHeader
            title="Finance Tracker"
            description="Manage your budgets, transactions and savings"
          />
          {isMobile === false && (
            <Button
              onClick={handleAdd}
              disabled={isLoading}
              className="gap-2"
              data-cy="finance-add-button"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Opening...
                </span>
              ) : (
                <>
                  <Plus className="size-4" />
                  {addLabel}
                </>
              )}
            </Button>
          )}
        </div>

        {/* Tabs + View toggle */}
        <div className="flex flex-col gap-4 p-4 lg:p-6 sm:flex-row sm:items-center sm:justify-between">
          <div data-cy="finance-tabs">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
              tabs={[
                { value: "overview", label: "Budgets" },
                { value: "savings", label: "Savings" },
                { value: "transactions", label: "Transactions" },
                { value: "analytics", label: "Analytics" },
              ]}
            />
          </div>

          {isMobile === false && (
            <ViewToggle value={viewMode} onValueChange={setViewMode} />
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div
        className={`flex-1 overflow-hidden no-scrollbar ${isMobile ? "pb-24" : "pb-4"}`}
      >
        <TabbedCarousel
          value={activeTab}
          onValueChange={setActiveTab}
          tabs={[
            { value: "overview", label: "Budgets" },
            { value: "savings", label: "Savings" },
            { value: "transactions", label: "Transactions" },
            { value: "analytics", label: "Analytics" },
          ]}
        >
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <BudgetsOverview
              viewMode={viewMode}
              currentEmail={currentEmail}
              onAddBudget={() => router.push("/finance/budget/add")}
            />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <SavingsSection
              viewMode={viewMode}
              currentEmail={currentEmail}
              onAddSavingsGoal={handleAdd}
            />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <TransactionsSection
              viewMode={viewMode}
              currentEmail={currentEmail}
              onImportTransaction={() => setStDialogOpen(true)}
              onAddTransaction={handleAdd}
            />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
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

      {/* FAB — mobile only */}
      {isMobile === true && (
        <Button
          onClick={handleAdd}
          disabled={isLoading}
          size="icon"
          data-cy="finance-fab-button"
          className="fixed bottom-24 right-4 size-12 rounded-full shadow-lg z-50"
          aria-label="Create goal"
        >
          {isLoading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Plus className="size-6" />
          )}
        </Button>
      )}
    </div>
  );
}
