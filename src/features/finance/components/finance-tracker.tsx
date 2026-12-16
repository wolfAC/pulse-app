"use client";

import { Button } from "@/components/ui/button";
import { NavTabs } from "@/components/ui/nav-tabs";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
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
import { RiskSection } from "./finance-risk";
import { useImportTransactions, useSetCashBalance } from "@/features/finance/hooks/mutations";
import { useAIMemory } from "@/features/ai/hooks/queries";
import { useUpsertAIMemory } from "@/features/ai/hooks/mutations";
import { usePrefs } from "@/lib/prefs/usePrefs";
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
  const [addChooserOpen, setAddChooserOpen] = useState(false);
  const { due } = useDueRecurring(currentEmail);

  const { isLoading: dataLoading } = useBudgets({ userEmail: currentEmail });
  const importTransactions = useImportTransactions();
  const setCashBalance = useSetCashBalance();
  const cashBalance = usePrefs((p) => p.cashBalance).data ?? null;
  const upsertMemory = useUpsertAIMemory();
  const { entries: memory } = useAIMemory(currentEmail || undefined);
  // The user's saved "payee means category" rules, so a statement import files known people and shops the same way.
  const categoryRules = Object.fromEntries(memory.filter((m) => m.kind === "category_rule").map((m) => [m.subject, m.content]));

  const router = useRouter();

  if (dataLoading) return <FinanceTrackerSkeleton />;

  const handleRememberRules = async (rules: { subject: string; category: string }[]) => {
    let saved = 0;
    let lastError = "";
    for (const rule of rules) {
      try {
        await upsertMemory.mutateAsync({ userEmail: currentEmail, kind: "category_rule", subject: rule.subject, content: rule.category });
        saved += 1;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "Could not save a rule.";
      }
    }
    if (saved > 0) toast({ title: "Rules saved", description: `${saved} ${saved === 1 ? "person" : "people"} will be filed the same way next time.` });
    if (lastError) toast({ variant: "destructive", title: "Some rules were not saved", description: lastError });
  };

  const handleSetBalance = async (amount: number, asOf: string) => {
    // A statement older than the balance already stored must not overwrite it.
    if (cashBalance && cashBalance.asOf > asOf) return;
    try {
      await setCashBalance.mutateAsync({ userEmail: currentEmail, amount, asOf });
      toast({ title: "Balance updated", description: `Your bank balance is set to ${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount)} for the forecast.` });
    } catch (error) {
      toast({ variant: "destructive", title: "Could not save the balance", description: error instanceof Error ? error.message : "Something went wrong." });
    }
  };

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
      // Savings goals and recurring payments live on this tab, so ask which one.
      setAddChooserOpen(true);
      return;
    }
    const href = activeTab === "overview" ? "/finance/budget/add" : "/finance/transaction/add";
    startNavigation(() => router.push(href));
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative animate-in fade-in-0 duration-200">
      {/* Sticky top section */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 px-4 pt-4 pb-4 lg:px-6 lg:pt-6 lg:pb-6">
        <PageHeader
          title="Finance Tracker"
          description="Manage your budgets, transactions, savings and commitments"
          className="mb-0"
        />
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          <div data-cy="finance-tabs" className="min-w-0 flex-1 lg:flex-none">
            <NavTabs
              value={activeTab}
              onValueChange={setActiveTab}
              tabs={[
                { value: "overview", label: "Budgets" },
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
            <TransactionsSection
              viewMode="grid"
              currentEmail={currentEmail}
              onImportTransaction={() => setStDialogOpen(true)}
              onAddTransaction={handleAdd}
            />
          </div>
          <div className="size-full overflow-y-auto no-scrollbar pb-6 space-y-8">
            <SavingsSection
              viewMode="grid"
              currentEmail={currentEmail}
              onAddSavingsGoal={() => router.push("/finance/savings/add")}
            />
            <RecurringSection
              currentEmail={currentEmail}
              addOpen={recurringAddOpen}
              onAddOpenChange={setRecurringAddOpen}
            />
          </div>
          <div className="size-full overflow-y-auto no-scrollbar space-y-4">
            <RiskSection currentEmail={currentEmail} />
            <FeatureGate feature={PREMIUM_FEATURES.ADVANCED_ANALYTICS}>
              <BudgetAnalytics currentEmail={currentEmail} />
            </FeatureGate>
          </div>
        </TabbedCarousel>
      </div>

      <ResponsiveDialog open={addChooserOpen} onOpenChange={setAddChooserOpen}>
        <ResponsiveDialogContent className="max-w-sm" data-cy="add-chooser">
          <ResponsiveDialogHeader>
            <DialogTitle>What do you want to add?</DialogTitle>
            <DialogDescription>Savings goals and recurring payments both live on this tab.</DialogDescription>
          </ResponsiveDialogHeader>
          <div className="grid gap-2 p-4 pt-0">
            <Button
              variant="outline"
              className="justify-start"
              onClick={() => {
                setAddChooserOpen(false);
                router.push("/finance/savings/add");
              }}
              data-cy="add-choose-savings"
            >
              Savings goal
            </Button>
            <Button
              variant="outline"
              className="justify-start"
              onClick={() => {
                setAddChooserOpen(false);
                setRecurringAddOpen(true);
              }}
              data-cy="add-choose-recurring"
            >
              Recurring payment
            </Button>
          </div>
        </ResponsiveDialogContent>
      </ResponsiveDialog>

      <StatementImportDialog
        open={stDialogOpen}
        onOpenChange={setStDialogOpen}
        currentEmail={currentEmail}
        onImport={handleImportTransactions}
        categoryRules={categoryRules}
        onRememberRules={handleRememberRules}
        onSetBalance={handleSetBalance}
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
