"use client";

import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/contexts/app-context";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBudgets } from "@/hooks/useBudgets";
import { useHabitGoals, useSavingsGoals } from "@/hooks/useGoals";
import { useHealth } from "@/hooks/useHealth";
import { usePerformance } from "@/hooks/usePerformance";
import { useTransactions } from "@/hooks/useTransactions";
import { cn } from "@/lib/utils";
import { setLoading } from "@/store/slices/app";
import { Searcher } from "fast-fuzzy";
import {
  ArrowRight,
  DollarSign,
  Heart,
  Search,
  Star,
  Target,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";

type Category = "Finance" | "Goals" | "Health" | "Performance";

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: Category;
  badge?: string;
  badgeColor?: string;
}

const categoryConfig: Record<
  Category,
  { icon: React.ElementType; color: string; bg: string; headerBg: string }
> = {
  Finance: {
    icon: DollarSign,
    color: "text-emerald-500",
    bg: "bg-emerald-500/15",
    headerBg: "bg-emerald-500/8",
  },
  Goals: {
    icon: Target,
    color: "text-violet-500",
    bg: "bg-violet-500/15",
    headerBg: "bg-violet-500/8",
  },
  Health: {
    icon: Heart,
    color: "text-rose-500",
    bg: "bg-rose-500/15",
    headerBg: "bg-rose-500/8",
  },
  Performance: {
    icon: Star,
    color: "text-amber-500",
    bg: "bg-amber-500/15",
    headerBg: "bg-amber-500/8",
  },
};

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const router = useRouter();
  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // ── selectors ─────────────────────────────────────────────────────────────
  const { currentEmail } = useAppContext();
  const { transactions } = useTransactions({ walletId: undefined }); // Simplified for global search
  const { budgets } = useBudgets();
  const { goals: savingsGoals } = useSavingsGoals({ userEmail: currentEmail });
  const { goals: habitGoals } = useHabitGoals({ userEmail: currentEmail });
  const { workouts, medicines } = useHealth({ userEmail: currentEmail });
  const { reviews } = usePerformance({ userEmail: currentEmail });

  // ── corpus ────────────────────────────────────────────────────────────────
  const corpus = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [];

    transactions.forEach((tx) =>
      items.push({
        id: `tx-${tx.id}`,
        title: tx.counterParty
          ? `${tx.counterParty} · ${tx.category}`
          : tx.category,
        subtitle: `${tx.type === "expense" ? "-" : "+"}₹${tx.amount} · ${tx.createdAt}${tx.note ? ` · ${tx.note}` : ""}`,
        category: "Finance",
        badge: tx.type === "expense" ? "Expense" : "Income",
        badgeColor:
          tx.type === "expense" ? "text-rose-500" : "text-emerald-500",
      }),
    );

    budgets.forEach((b) =>
      items.push({
        id: `bgt-${b.id}`,
        title: `${b.category} Budget`,
        subtitle: `Limit ₹${b.limit} · ${b.month}`,
        category: "Finance",
        badge: "Budget",
      }),
    );

    savingsGoals.forEach((sg) =>
      items.push({
        id: `sg-${sg.id}`,
        title: sg.title,
        subtitle: `₹${sg.currentAmount} / ₹${sg.targetAmount}${sg.deadline ? ` · due ${sg.deadline}` : ""}`,
        category: "Finance",
        badge: "Savings",
      }),
    );

    habitGoals.forEach((g) =>
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        subtitle: `${g.progress}% complete · ${g.priority} priority · due ${g.dueDate}`,
        category: "Goals",
        badge: g.status,
      }),
    );

    medicines.forEach((m) =>
      items.push({
        id: `med-${m.id}`,
        title: m.name,
        subtitle: `${m.dose} ${m.unit} · ${m.frequency}`,
        category: "Health",
        badge: "Medicine",
      }),
    );

    workouts.forEach((w) =>
      items.push({
        id: `wkt-${w.id}`,
        title: w.name || w.type,
        subtitle: `${w.duration} min · ${w.caloriesBurned} kcal${w.distance ? ` · ${w.distance} km` : ""}`,
        category: "Health",
        badge: w.type,
      }),
    );

    reviews.forEach((r) =>
      items.push({
        id: `rev-${r.id}`,
        title: `${r.period.charAt(0).toUpperCase() + r.period.slice(1)} Review`,
        subtitle: `Score ${r.overallScore}/100 · Productivity ${r.metrics.productivity} · Quality ${r.metrics.quality}`,
        category: "Performance",
        badge: `${r.overallScore}%`,
      }),
    );

    return items;
  }, [
    transactions,
    budgets,
    savingsGoals,
    habitGoals,
    workouts,
    reviews,
    medicines,
  ]);

  // ── fuzzy ─────────────────────────────────────────────────────────────────
  const searcher = useMemo(
    () =>
      corpus.length > 0
        ? new Searcher(corpus, {
            keySelector: (item) => `${item.title} ${item.subtitle}`,
            threshold: 0.6,
          })
        : null,
    [corpus],
  );

  const results = useMemo<SearchResult[]>(() => {
    if (!query.trim()) return corpus.slice(0, 24);
    if (!searcher) return [];
    return searcher.search(query).slice(0, 30);
  }, [query, corpus, searcher]);

  const grouped = useMemo(() => {
    const map = new Map<Category, SearchResult[]>();
    for (const r of results) {
      const arr = map.get(r.category) ?? [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return map;
  }, [results]);

  const handleAction = useCallback((id: string, category: Category) => {
    dispatch(setLoading(true));

    const recordId = id.split("-")[1];
    let targetPath = "";

    if (category === "Finance") {
      if (id.startsWith("tx-"))
        targetPath = `/finance/transaction/edit/${recordId}`;
      else if (id.startsWith("bgt-"))
        targetPath = `/finance/budget/edit/${recordId}`;
      else if (id.startsWith("sg-"))
        targetPath = `/finance/savings/edit/${recordId}`;
    } else if (category === "Goals") {
      if (id.startsWith("goal-")) targetPath = `/goals/goal/edit/${recordId}`;
    } else if (category === "Health") {
      targetPath = `/health/entry/add`;
    } else if (category === "Performance") {
      if (id.startsWith("rev-"))
        targetPath = `/performance/review/edit/${recordId}`;
    }

    if (targetPath) {
      router.replace(targetPath);
    } else {
      const roots = {
        Finance: "/finance",
        Goals: "/goals",
        Health: "/health",
        Performance: "/performance",
      };
      router.replace(roots[category]);
    }

    onClose();
  }, [dispatch, router, onClose]);
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter") {
        if (results.length > 0) {
          const active = results[activeIndex];
          handleAction(active.id, active.category);
        }
      }
      if (e.key === "ArrowDown")
        setActiveIndex((i) => Math.min(i + 1, results.length - 1));
      if (e.key === "ArrowUp") setActiveIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, results.length, onClose, results, activeIndex, handleAction]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        inputRef.current?.focus();
        setQuery("");
        setActiveIndex(0);
      }, 50);
    }
  }, [open]);

  if (!open) return null;

  let globalIdx = 0;

  return (
    <>
      {/* Backdrop — matches Dialog overlay */}
      <div className="fixed inset-0 z-200 bg-black/50" onClick={onClose} />

      {/* Panel — mirrors DialogContent: centered, rounded, shadow, border */}
      <div
        className={cn(
          "fixed z-201 w-full flex flex-col overflow-hidden border border-border bg-popover shadow-xl",
          isMobile
            ? "bottom-0 left-0 right-0 rounded-t-2xl"
            : "left-1/2 top-[10%] -translate-x-1/2 sm:max-w-lg md:max-w-xl rounded-xl",
        )}
        style={{ maxHeight: isMobile ? "85dvh" : "78dvh" }}
      >
        {isMobile && (
          <div className="w-10 h-1 bg-muted-foreground/30 mx-auto mt-2 mb-1 rounded-full" />
        )}
        {/* ── DialogHeader equivalent — search input ────────────────────── */}
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search transactions, goals, workouts…"
            className="flex-1 min-w-0 bg-transparent py-3.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none"
          />
          {/* Close button — mirrors Dialog's X button */}
          <button
            onClick={onClose}
            className="shrink-0 rounded-sm p-1 text-muted-foreground opacity-70 hover:opacity-100 transition-opacity ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            <X className="size-4" />
            <span className="sr-only">Close</span>
          </button>
        </div>

        {/* ── Body — results / empty states ─────────────────────────────── */}

        {/* Empty corpus */}
        {corpus.length === 0 && (
          <div className="px-6 py-10 text-center">
            <Search className="mx-auto mb-3 size-8 text-muted-foreground/25" />
            <p className="text-sm font-medium text-foreground">No data yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add transactions, goals, or workouts to search them here.
            </p>
          </div>
        )}

        {/* No match */}
        {corpus.length > 0 && query.trim() !== "" && results.length === 0 && (
          <div className="px-6 py-10 text-center">
            <Search className="mx-auto mb-3 size-8 text-muted-foreground/25" />
            <p className="text-sm font-medium text-foreground">
              No results found
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              No results for{" "}
              <span className="font-semibold text-foreground">
                &quot;{query}&quot;
              </span>
            </p>
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="overflow-y-auto overscroll-contain">
            {(["Finance", "Goals", "Health", "Performance"] as Category[]).map(
              (cat) => {
                const items = grouped.get(cat);
                if (!items?.length) return null;
                const { icon: Icon, color, bg } = categoryConfig[cat];

                return (
                  <div key={cat}>
                    {/* Category header */}
                    <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-2 backdrop-blur-sm">
                      <div
                        className={cn(
                          "flex items-center justify-center rounded-md p-1",
                          bg,
                        )}
                      >
                        <Icon className={cn("size-3", color)} />
                      </div>
                      <span
                        className={cn(
                          "text-[10px] font-bold uppercase tracking-widest",
                          color,
                        )}
                      >
                        {cat}
                      </span>
                      <span className="ml-auto rounded-full bg-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {items.length}
                      </span>
                    </div>

                    {/* Result rows */}
                    {items.map((item) => {
                      const idx = globalIdx++;
                      const isActive = idx === activeIndex;

                      return (
                        <div
                          key={item.id}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handleAction(item.id, item.category)}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 border-b border-border/40 px-4 py-3 last:border-0 transition-colors",
                            isActive ? "bg-accent/10" : "hover:bg-muted/40",
                          )}
                        >
                          {/* Category dot */}
                          <div
                            className={cn(
                              "mt-1 size-1.5 shrink-0 self-start rounded-full",
                              bg.replace("/15", "/70"),
                            )}
                          />

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-foreground leading-snug">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground mt-0.5 leading-snug">
                              {item.subtitle}
                            </p>
                          </div>

                          {item.badge && (
                            <Badge
                              variant="secondary"
                              className={cn(
                                "hidden sm:inline-flex shrink-0 text-[10px] font-medium",
                                item.badgeColor,
                              )}
                            >
                              {item.badge}
                            </Badge>
                          )}

                          <ArrowRight
                            className={cn(
                              "size-3.5 shrink-0 text-muted-foreground/30 transition-opacity",
                              isActive ? "opacity-100" : "opacity-0",
                            )}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              },
            )}
          </div>
        )}

        {/* ── DialogFooter equivalent ───────────────────────────────────── */}
        <div className="flex shrink-0 items-center justify-between border-t border-border bg-muted/30 px-4 py-2">
          <div className="hidden sm:flex items-center gap-3 text-[10px] text-muted-foreground/60">
            <span>
              <kbd className="font-mono rounded bg-border px-1 py-0.5">↑↓</kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="font-mono rounded bg-border px-1 py-0.5">↵</kbd>{" "}
              open
            </span>
            <span>
              <kbd className="font-mono rounded bg-border px-1 py-0.5">ESC</kbd>{" "}
              close
            </span>
          </div>
          <span className="sm:hidden text-[10px] text-muted-foreground/60">
            Tap a result to open
          </span>
          <span className="text-[10px] text-muted-foreground/60">
            {results.length} result{results.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
    </>
  );
}
