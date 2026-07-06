"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { PageHeader } from "@/components/ui/page-header";
import { useMobileContext } from "@/contexts/mobile-context";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useAppLoading } from "@/hooks/use-app-loading";
import { toast } from "@/hooks/use-toast";
import { setLoading } from "@/store/slices/app";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { FeatureGate } from "@/features/premium/components/feature-gate";
import { PREMIUM_FEATURES } from "@/lib/premium";
import type { Transaction } from "@/features/finance/types";
import { transactionsRepo } from "@/repositories/transactionsRepo";
import { BudgetsOverview } from "./finance-overview";
import { SavingsSection } from "./finance-savings";
import { TransactionsSection } from "./finance-transaction";
import { StatementImportDialog } from "./statement-import-dialog";
import { TabbedCarousel } from "@/components/ui/tabbed-carousel";
import BudgetAnalytics from "./finance-analytics";
import { useBudgets } from "@/features/finance/hooks/useBudgets";
import { FinanceTrackerSkeleton } from "./finance-tracker-skeleton";

export function FinanceTracker() {
  const dispatch = useDispatch();
  const { isMobile } = useMobileContext();
  const currentEmail = useCurrentEmail();
  const isLoading = useAppLoading();

  const [activeTab, setActiveTab] = useState("overview");
  const [stDialogOpen, setStDialogOpen] = useState(false);

  const { isLoading: dataLoading } = useBudgets({ userEmail: currentEmail });

  const router = useRouter();

  if (dataLoading) return <FinanceTrackerSkeleton />;

  const handleAdd = () => {
    dispatch(setLoading(true));
    if (activeTab === "overview") router.push("/finance/budget/add");
    else if (activeTab === "savings") router.push("/finance/savings/add");
    else router.push("/finance/transaction/add");
  };

  const addLabel =
    activeTab === "overview"
      ? "Add Budget"
      : activeTab === "savings"
        ? "Add Goal"
        : "Add Transaction";

  const handleImportTransactions = async (transactions: Transaction[]) => {
    try {
      await transactionsRepo.createMany(transactions);
      toast({
        title: "Transactions imported",
        description: `${transactions.length} transaction${
          transactions.length === 1 ? "" : "s"
        } added to your history.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to import transactions",
        description:
          error instanceof Error
            ? error.message
            : "Something went wrong while importing your transactions.",
      });
      throw error;
    }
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
        <div className="flex items-center gap-3 shrink-0">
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
              viewMode="grid"
              currentEmail={currentEmail}
              onAddBudget={() => router.push("/finance/budget/add")}
            />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <SavingsSection
              viewMode="grid"
              currentEmail={currentEmail}
              onAddSavingsGoal={handleAdd}
            />
          </div>
          <div className="h-full w-full overflow-y-auto no-scrollbar">
            <TransactionsSection
              viewMode="grid"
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
