import { Check, SlidersHorizontal } from "lucide-react";
import { usePopOpen } from "@/hooks/use-pop";
import { Button } from "@/components/ui/button";
import { DateFilter } from "@/components/ui/date-filter";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FormCard } from "@/components/ui/form-card";
import { Label } from "@/components/ui/label";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogFooter, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { getCategoryIcon } from "@/features/finance/utils";
import { cn } from "@/lib/utils";
import { getLocalMonthKey } from "@/utils/date";
import type { TransactionType } from "../types";

export interface FinanceFilters {
  month: string;
  type: "all" | TransactionType;
  category: string;
  budgets: "all" | "over" | "on-track";
  goals: "all" | "in-progress" | "completed";
}

export const defaultFilters = (): FinanceFilters => ({ month: getLocalMonthKey(new Date()), type: "all", category: "all", budgets: "all", goals: "all" });

export type FilteredTab = "overview" | "transactions" | "analytics";

/** The filter button of the tab row and the pop-up it opens. */
export function FinanceFilter({ tab, filters, onChange, categories, count }: {
  tab: FilteredTab;
  filters: FinanceFilters;
  onChange: (next: Partial<FinanceFilters>) => void;
  categories: string[];
  /** Transactions that match. */
  count: number;
}) {
  const [open, setOpen] = usePopOpen("filter");
  const d = defaultFilters();
  const active =
    filters.month !== d.month ||
    (tab === "transactions" && (filters.type !== "all" || filters.category !== "all")) ||
    (tab === "overview" && (filters.budgets !== "all" || filters.goals !== "all"));
  const monthCy = { overview: "budgets-month-filter", transactions: "transaction-month-filter", analytics: "analytics-month-filter" }[tab];

  return (
    <>
      <Button variant="ghost" size="icon" aria-label="Filter" data-active={active} data-cy="finance-filter-button" className={cn(active && "text-primary")} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" className="size-5" />
      </Button>
      {open && (
        <ResponsiveDialog open asPage onOpenChange={setOpen}>
          <ResponsiveDialogContent data-cy="finance-filter">
            <ResponsiveDialogHeader>
              <DialogTitle>Show what?</DialogTitle>
              <DialogDescription>Choose what the list shows.</DialogDescription>
            </ResponsiveDialogHeader>
            <div className="no-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-4">
              {tab === "transactions" && (
                <Segments
                  label="Show"
                  dataCy="finance-type-filter"
                  value={filters.type}
                  onValueChange={(type) => onChange({ type })}
                  options={[{ value: "all", label: "All" }, { value: "expense", label: "Expenses" }, { value: "income", label: "Income" }]}
                />
              )}
              <FormCard>
                <div>
                  <Label>Month</Label>
                  <DateFilter value={filters.month} onChange={(month) => onChange({ month })} variant="month" dataCy={monthCy} fitContent />
                </div>
              </FormCard>
              {tab === "transactions" && categories.length > 0 && (
                <div role="group" aria-label="Category" data-cy="finance-category-filter" className="flex flex-wrap gap-1.5">
                  {categories.map((category) => {
                    const { icon: Icon } = getCategoryIcon(category);
                    const on = filters.category === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange({ category: on ? "all" : category })}
                        className={cn("flex h-11 cursor-pointer items-center gap-2 px-3 text-[0.9375rem] font-semibold outline-none focus-visible:underline", on ? "bg-primary text-primary-foreground" : "bg-tint")}
                      >
                        <Icon aria-hidden="true" className="size-4.5" />
                        {category}
                      </button>
                    );
                  })}
                </div>
              )}
              {tab === "overview" && (
                <>
                  <Segments
                    label="Budgets"
                    dataCy="budgets-status-filter"
                    value={filters.budgets}
                    onValueChange={(budgets) => onChange({ budgets })}
                    options={[{ value: "all", label: "All budgets" }, { value: "over", label: "Over limit" }, { value: "on-track", label: "On track" }]}
                  />
                  <Segments
                    label="Savings goals"
                    dataCy="savings-filter"
                    value={filters.goals}
                    onValueChange={(goals) => onChange({ goals })}
                    options={[{ value: "all", label: "All goals" }, { value: "in-progress", label: "In progress" }, { value: "completed", label: "Done" }]}
                  />
                </>
              )}
            </div>
            <ResponsiveDialogFooter>
              <Button size="lg" icon={<Check aria-hidden="true" />} onClick={() => setOpen(false)} data-cy="finance-filter-done">
                {tab === "transactions" ? `Show ${count} transaction${count === 1 ? "" : "s"}` : "Done"}
              </Button>
            </ResponsiveDialogFooter>
          </ResponsiveDialogContent>
        </ResponsiveDialog>
      )}
    </>
  );
}
