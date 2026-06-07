"use client";

import { Badge } from "@/components/ui/badge";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useBudgets } from "@/features/finance/hooks/useBudgets";
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import {
  useGoals,
  useSavingsGoals,
} from "@/features/goals/hooks/useGoals";
import { useHealth } from "@/features/health/hooks/useHealth";
import { useEvents } from "@/features/events/hooks/useEvents";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { useHabits } from "@/features/habits/hooks/useHabits";
import { useLearningItems } from "@/features/learning/hooks/useLearningItems";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { setLoading } from "@/store/slices/app";
import { Searcher } from "fast-fuzzy";
import { ArrowRight, DollarSign, Search, Star, Target, X } from "lucide-react";
import { SearchField } from "@/components/ui/search-field";
import { EmptyState } from "@/components/ui/empty-state";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_ROUTE_MAP, SearchResultType } from "@/lib/search/routeMap";
import { categoryConfig } from "../constants";
import { Category, GlobalSearchProps, SearchResult } from "../types";
import { usePerformance } from "../../performance/hooks/usePerformance";

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const router = useRouter();
  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 150);
  const [activeIndex, setActiveIndex] = useState(0);

  // ── selectors ─────────────────────────────────────────────────────────────
  const currentEmail = useCurrentEmail();
  const { transactions } = useTransactions({ walletId: undefined }); // Simplified for global search
  const { budgets } = useBudgets();
  const { goals: savingsGoals } = useSavingsGoals({ userEmail: currentEmail });
  const { goals: outcomeGoals } = useGoals({ userEmail: currentEmail });
  const { workouts, medicines } = useHealth({ userEmail: currentEmail });
  const { reviews } = usePerformance({ userEmail: currentEmail });
  const { notifications } = useNotifications({ userEmail: currentEmail });
  const { events } = useEvents({ userEmail: currentEmail });
  const { habits } = useHabits();
  const learningItemsHook = useLearningItems();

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

    outcomeGoals.forEach((g) =>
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

    notifications.forEach((n) =>
      items.push({
        id: `ntf-${n.id}`,
        title: n.title,
        subtitle: `${n.message} · ${new Date(n.createdAt).toLocaleDateString()}`,
        category: "Notifications",
        badge: n.read ? "Read" : "New",
        badgeColor: n.read ? "text-muted-foreground" : "text-primary",
      }),
    );

    events.forEach((e) =>
      items.push({
        id: `evt-${e.id}`,
        title: e.title,
        subtitle: `${new Date(e.startDate).toLocaleDateString()} · ${e.category}`,
        category: "Events",
        badge: e.impactLevel > 3 ? "High Impact" : "Normal",
        badgeColor:
          e.impactLevel > 3 ? "text-rose-500" : "text-muted-foreground",
      }),
    );

    habits.forEach((h) =>
      items.push({
        id: `hb-${h.id}`,
        title: h.name,
        subtitle: `${h.frequency} habit`,
        category: "Habits",
        badge: "Habit",
      }),
    );

    (learningItemsHook ?? []).forEach((l) =>
      items.push({
        id: `ln-${l.id}`,
        title: l.title,
        subtitle: `${l.type} · ${l.status}`,
        category: "Learning",
        badge: l.status,
      }),
    );

    // Static Settings links
    items.push(
      {
        id: "set-profile",
        title: "Profile Settings",
        subtitle: "Change your name and email",
        category: "Settings",
        badge: "Config",
      },
      {
        id: "set-appearance",
        title: "Appearance",
        subtitle: "Theme, primary color, and currency",
        category: "Settings",
        badge: "Config",
      },
      {
        id: "set-security",
        title: "Security",
        subtitle: "Manage your PIN and authentication",
        category: "Settings",
        badge: "Config",
      },
    );

    return items;
  }, [
    transactions,
    budgets,
    savingsGoals,
    outcomeGoals,
    workouts,
    reviews,
    medicines,
    notifications,
    events,
    habits,
    learningItemsHook,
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
    if (!debouncedQuery.trim()) return corpus.slice(0, 24);
    if (!searcher) return [];
    return searcher.search(debouncedQuery).slice(0, 30);
  }, [debouncedQuery, corpus, searcher]);

  const grouped = useMemo(() => {
    const map = new Map<Category, SearchResult[]>();
    for (const r of results) {
      const arr = map.get(r.category) ?? [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return map;
  }, [results]);

  const handleAction = useCallback(
    (id: string, category: Category) => {
      dispatch(setLoading(true));

      const recordId = id.split("-")[1];
      let targetPath = "";

      if (category === "Settings") {
        if (id === "set-profile") targetPath = `/settings#profile`;
        else if (id === "set-appearance") targetPath = `/settings#appearance`;
        else if (id === "set-security") targetPath = `/settings#security`;
      } else {
        // Map internal ID format back to SearchResultType for the route map
        const typeMap: Record<string, SearchResultType> = {
          "tx": "transaction",
          "bgt": "budget",
          "sg": "savingsGoal",
          "goal": "goal",
          "med": "medicine",
          "wkt": "healthWorkout",
          "rev": "review",
          "ntf": "notification",
          "evt": "event",
          "hb": "habit",
          "ln": "learningItem",
        };
        const prefix = id.split("-")[0];
        const type = typeMap[prefix];

        if (type) {
          targetPath = SEARCH_ROUTE_MAP[type](recordId);
        } else {
          const roots: Record<string, string> = {
            Finance: "/finance",
            Goals: "/goals",
            Health: "/health",
            Performance: "/performance",
            Notifications: "/notifications",
            Events: "/events",
            Habits: "/habits",
            Learning: "/learning",
            Settings: "/settings",
          };
          targetPath = roots[category] || "/";
        }
      }

      if (targetPath) {
        router.push(targetPath);
      }

      onClose();
    },
    [dispatch, router, onClose],
  );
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
      // Prefetch main module pages to reduce latency when navigating from search
      const modules = ["/finance", "/goals", "/health", "/performance", "/events", "/habits", "/learning", "/notifications"];
      modules.forEach(path => router.prefetch(path));

      setTimeout(() => {
        inputRef.current?.focus();
        setQuery("");
        setActiveIndex(0);
      }, 50);
    }
  }, [open, router]);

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
          <SearchField
            ref={inputRef}
            value={query}
            onChange={(val) => {
              setQuery(val);
              setActiveIndex(0);
            }}
            placeholder="Search transactions, goals, workouts…"
            className="border-none bg-transparent h-auto py-3.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus-visible:ring-0"
            onClear={() => {
              setQuery("");
              setActiveIndex(0);
            }}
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
          <EmptyState
            icon={Search}
            title="No data yet"
            description="Add transactions, goals, or workouts to search them here."
          />
        )}

        {/* No match */}
        {corpus.length > 0 && query.trim() !== "" && results.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <EmptyState
              icon={Search}
              title="No results found"
              description={`No results for &quot;${query}&quot;. Try a different search term.`}
            />
            <div className="mt-8 w-full max-w-xs space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
                Suggested Actions
              </p>
              <div className="grid grid-cols-1 gap-2">
                {[
                  {
                    label: "Add Transaction",
                    path: "/finance/transaction/add",
                    icon: DollarSign,
                  },
                  {
                    label: "Create Event",
                    path: "/events/event/add",
                    icon: Target,
                  },
                  {
                    label: "Set New Goal",
                    path: "/goals/goal/add",
                    icon: Star,
                  },
                ].map((action) => (
                  <button
                    key={action.path}
                    onClick={() => {
                      router.replace(action.path);
                      onClose();
                    }}
                    className="flex items-center gap-3 rounded-lg border border-border p-3 text-left text-sm transition-colors hover:bg-muted/50"
                  >
                    <action.icon className="size-4 text-muted-foreground" />
                    <span className="flex-1 font-medium">{action.label}</span>
                    <ArrowRight className="size-3.5 text-muted-foreground/30" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="overflow-y-auto overscroll-contain">
            {(
              [
                "Finance",
                "Goals",
                "Health",
                "Performance",
                "Notifications",
                "Events",
                "Habits",
                "Learning",
                "Settings",
              ] as Category[]
            ).map((cat) => {
              const allItems = grouped.get(cat);
              if (!allItems?.length) return null;

              const items = allItems.slice(0, 4);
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
                      {allItems.length}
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
            })}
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
