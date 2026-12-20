"use client";

import { DialogClose, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useBudgets } from "@/features/finance/hooks/queries";
import { useTransactions } from "@/features/finance/hooks/queries";
import { useGoals, useSavingsGoals } from "@/features/goals/hooks/queries";
import { useHealth } from "@/features/health/hooks/queries";
import { useEvents } from "@/features/events/hooks/queries";
import { useHabits } from "@/features/habits/hooks/queries";
import { useLearningItems } from "@/features/learning/hooks/queries";
import { useNotifications } from "@/features/notifications/hooks/queries";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/formatters";
import { Searcher } from "fast-fuzzy";
import {
  ArrowRight,
  CalendarPlus,
  ChevronRight,
  DollarSign,
  Loader2,
  Search,
  Target,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useSearchParams, usePathname, useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_ROUTE_MAP, SearchResultType } from "@/lib/search/routeMap";
import { categoryConfig } from "../constants";
import { Category, GlobalSearchProps, SearchResult } from "../types";
import { usePerformance } from "../../performance/hooks/queries";

// Single source of truth for both the category-grouped rendering order and
// the `visibleResults` flattening below — they MUST stay in sync, since
// `visibleResults` exists specifically to mirror what actually renders.
const CATEGORY_ORDER: Category[] = [
  "History",
  "Finance",
  "Goals",
  "Health",
  "Performance",
  "Notifications",
  "Events",
  "Habits",
  "Learning",
  "Settings",
];

// Module landing pages, used when a result has no deep link.
const CATEGORY_ROOTS: Partial<Record<Category, string>> = {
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

const QUICK_ACTIONS = [
  {
    label: "Add Transaction",
    path: "/finance/transaction/add",
    icon: DollarSign,
  },
  {
    label: "Create Event",
    path: "/events/event/add",
    icon: CalendarPlus,
  },
  {
    label: "Set New Goal",
    path: "/goals/goal/add",
    icon: Target,
  },
];

/** Where to start when there is nothing typed: the things people create most. */
function QuickStart({ onGo, className }: { onGo: (path: string) => void; className?: string }) {
  return (
    <div className={cn("grid w-full grid-cols-1 gap-2 sm:grid-cols-3", className)}>
      {QUICK_ACTIONS.map((action) => (
        <button
          key={action.path}
          type="button"
          onClick={() => onGo(action.path)}
          className="pressable group flex items-center gap-3 rounded-2xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:flex-col sm:items-start sm:gap-2"
        >
          <span className="icon-tile size-9 shrink-0 rounded-xl">
            <action.icon className="size-4 text-primary-emphasis" aria-hidden="true" />
          </span>
          <span className="text-sm font-medium leading-tight text-foreground">{action.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Bolds the first case-insensitive occurrence of the query in a result title. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent font-semibold text-primary-emphasis">
        {text.slice(at, at + q.length)}
      </mark>
      {text.slice(at + q.length)}
    </>
  );
}

function MobileResultRow({
  item,
  id,
  query,
  isLoading,
  onSelect,
}: {
  item: SearchResult;
  id: string;
  query: string;
  isLoading: boolean;
  onSelect: (id: string, category: Category) => void;
}) {
  const { icon: Icon, color } = categoryConfig[item.category];
  return (
    <button
      id={id}
      role="option"
      aria-selected={false}
      onClick={() => onSelect(item.id, item.category)}
      className="pressable flex w-full min-h-15 items-center gap-3 px-3.5 py-2.5 text-left active:bg-foreground/5"
    >
      <div className="icon-tile size-9 rounded-xl">
        <Icon className={cn("size-4", color)} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem] font-medium leading-snug text-foreground">
          <Highlight text={item.title} query={query} />
        </p>
        <p className="mt-0.5 truncate text-xs leading-snug text-muted-foreground">
          {item.subtitle}
        </p>
      </div>
      {item.badge && (
        <span
          className={cn(
            "max-w-24 shrink-0 truncate rounded-full bg-foreground/6 px-2 py-0.5 text-[11px] font-medium capitalize",
            item.badgeColor ?? "text-muted-foreground",
          )}
        >
          {item.badge}
        </span>
      )}
      {isLoading ? (
        <Loader2
          className="size-4 shrink-0 animate-spin text-muted-foreground/60"
          aria-hidden="true"
        />
      ) : (
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground/40"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

function MobileSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="px-4 pt-5">
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

// Memoized so hovering a row (setActiveIndex) only re-renders the row whose
// isActive flag actually changed, not the whole results list.
const DesktopResultRow = memo(function DesktopResultRow({
  item,
  idx,
  isActive,
  isLoading,
  query,
  onHover,
  onSelect,
}: {
  item: SearchResult;
  idx: number;
  isActive: boolean;
  isLoading: boolean;
  query: string;
  onHover: (idx: number) => void;
  onSelect: (id: string, category: Category) => void;
}) {
  const { icon: Icon, color } = categoryConfig[item.category];
  return (
    <div
      id={`search-option-${idx}`}
      role="option"
      aria-selected={isActive}
      onMouseEnter={() => onHover(idx)}
      onClick={() => onSelect(item.id, item.category)}
      className={cn(
        "pressable relative mx-2 flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
        isActive ? "bg-primary/10" : "hover:bg-foreground/4",
      )}
    >
      {/* The row you are on: a bar at the edge, so it reads without relying on colour alone */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-full bg-primary transition-opacity",
          isActive ? "opacity-100" : "opacity-0",
        )}
      />
      <div className="icon-tile size-9 shrink-0 rounded-xl">
        <Icon className={cn("size-4", color)} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium leading-snug text-foreground">
          <Highlight text={item.title} query={query} />
        </p>
        <p className="mt-0.5 truncate text-xs leading-snug text-muted-foreground">
          {item.subtitle}
        </p>
      </div>
      {item.badge && (
        <Badge
          variant="secondary"
          className={cn("shrink-0 text-[11px] font-medium capitalize", item.badgeColor)}
        >
          {item.badge}
        </Badge>
      )}
      {isLoading ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground/60" aria-hidden="true" />
      ) : (
        <ArrowRight
          className={cn(
            "size-4 shrink-0 text-primary-emphasis transition-opacity",
            isActive ? "opacity-100" : "opacity-0",
          )}
          aria-hidden="true"
        />
      )}
    </div>
  );
});

export function GlobalSearch({
  open,
  onClose,
  query,
  onQueryChange,
}: GlobalSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, 150);
  const [activeIndex, setActiveIndex] = useState(0);
  const [history, setHistory] = useState<SearchResult[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  // Mobile-only category filter chip; reset whenever the query changes.
  const [categoryFilter, setCategoryFilter] = useState<Category | null>(null);
  const pathAtClick = useRef("");

  useEffect(() => {
    const saved = localStorage.getItem("pulse_search_history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse search history", e);
      }
    }
  }, []);

  // ── selectors ─────────────────────────────────────────────────────────────
  const currentEmail = useCurrentEmail();
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const { transactions } = useTransactions({
    userEmail: currentEmail,
    walletId: undefined,
    all: true,
  }); // Simplified for global search
  const { budgets } = useBudgets({ userEmail: currentEmail });
  const { goals: savingsGoals } = useSavingsGoals({ userEmail: currentEmail });
  const { goals: allOutcomeGoals } = useGoals({ userEmail: currentEmail });
  const outcomeGoals =
    activeContext === "all"
      ? allOutcomeGoals
      : allOutcomeGoals.filter(
          (g) => (g.context ?? "personal") === activeContext,
        );
  const { workouts, medicines } = useHealth({ userEmail: currentEmail });
  const { reviews } = usePerformance({ userEmail: currentEmail });
  const { notifications } = useNotifications({ userEmail: currentEmail });
  const { events } = useEvents({ userEmail: currentEmail });
  const { habits: allHabits } = useHabits(currentEmail ?? undefined);
  const habits =
    activeContext === "all"
      ? allHabits
      : allHabits.filter((h) => (h.context ?? "personal") === activeContext);
  const learningItemsHook = useLearningItems();

  // ── corpus ────────────────────────────────────────────────────────────────
  const corpus = useMemo<SearchResult[]>(() => {
    // GlobalSearch stays mounted app-wide, so without this guard the corpus
    // (sorting every dataset + rebuilding the fuzzy index below) would
    // recompute on every data change everywhere in the app, even while the
    // dialog is closed and none of it is visible.
    if (!open) return [];

    const items: SearchResult[] = [];

    const sortDesc = <T extends { createdAt?: number }>(arr: T[]) =>
      [...arr].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

    sortDesc(transactions).forEach((tx) =>
      items.push({
        id: `tx-${tx.id}`,
        title: tx.counterParty
          ? `${tx.counterParty} · ${tx.category}`
          : tx.category,
        subtitle: `${tx.type === "expense" ? "-" : "+"}₹${tx.amount} · ${formatDate(tx.createdAt)}${tx.note ? ` · ${tx.note}` : ""}`,
        category: "Finance",
        badge: tx.type === "expense" ? "Expense" : "Income",
        badgeColor:
          tx.type === "expense" ? "text-destructive" : "text-success",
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

    sortDesc(savingsGoals).forEach((sg) =>
      items.push({
        id: `sg-${sg.id}`,
        title: sg.title,
        subtitle: `₹${sg.currentAmount} / ₹${sg.targetAmount}${sg.deadline ? ` · due ${sg.deadline}` : ""}`,
        category: "Finance",
        badge: "Savings",
      }),
    );

    sortDesc(outcomeGoals).forEach((g) =>
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        subtitle: `${g.progress}% complete · ${g.priority} priority · due ${g.dueDate}`,
        category: "Goals",
        badge: g.status,
      }),
    );

    sortDesc(medicines).forEach((m) =>
      items.push({
        id: `med-${m.id}`,
        title: m.name,
        subtitle: `${m.dose} ${m.unit} · ${m.frequency}`,
        category: "Health",
        badge: "Medicine",
      }),
    );

    sortDesc(workouts).forEach((w) =>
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
        subtitle: `Score ${r.overallScore}/100 · ${r.context === "personal" ? `Wellbeing ${r.metrics.wellbeing ?? "—"}` : `Productivity ${r.metrics.productivity ?? "—"}`}`,
        category: "Performance",
        badge: `${r.overallScore}%`,
      }),
    );

    sortDesc(notifications).forEach((n) =>
      items.push({
        id: `ntf-${n.id}`,
        title: n.title,
        subtitle: n.message,
        category: "Notifications",
        badge: n.read ? "Read" : "Unread",
        badgeColor: n.read ? undefined : "text-info",
      }),
    );

    [...events]
      .sort(
        (a, b) =>
          new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      )
      .forEach((e) =>
        items.push({
          id: `evt-${e.id}`,
          title: e.title,
          subtitle: (() => {
            const d = new Date(e.startDate);
            return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()} · ${e.category}`;
          })(),
          category: "Events",
          badge: e.impactLevel > 3 ? "High Impact" : "Normal",
          badgeColor:
            e.impactLevel > 3 ? "text-warning" : "text-muted-foreground",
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
        // Lets Global Search find an item by tag/platform/author too, not
        // just its title — the Learning tracker has no search of its own.
        keywords: [l.tags.join(" "), l.platform, l.author, l.source]
          .filter(Boolean)
          .join(" "),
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
    open,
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
            keySelector: (item) =>
              `${item.title} ${item.subtitle} ${item.keywords ?? ""}`,
            threshold: 0.6,
          })
        : null,
    [corpus],
  );

  const results = useMemo<SearchResult[]>(() => {
    if (!debouncedQuery.trim()) {
      const historyItems = history.map((h) => ({
        ...h,
        category: "History" as Category,
      }));
      return [...historyItems, ...corpus];
    }
    if (!searcher) return [];
    return searcher.search(debouncedQuery).slice(0, 30);
  }, [debouncedQuery, corpus, searcher, history]);

  const grouped = useMemo(() => {
    const map = new Map<Category, SearchResult[]>();
    for (const r of results) {
      const arr = map.get(r.category) ?? [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return map;
  }, [results]);

  // Flattened list of what is ACTUALLY rendered as DOM rows below — same
  // category order, same "first 5 per category" cap as the JSX render loop.
  // `results` (the full corpus/match set) is the wrong bound for keyboard
  // navigation and aria-activedescendant once any category has >5 matches,
  // since only 5 per category get a DOM row (and thus a `search-option-N`
  // id). `visibleResults[N]` is guaranteed to be the same item as the Nth
  // rendered row, so activeIndex can never point past the last real row.
  const visibleResults = useMemo(() => {
    const flat: SearchResult[] = [];
    for (const cat of CATEGORY_ORDER) {
      const allItems = grouped.get(cat);
      if (!allItems?.length) continue;
      flat.push(...allItems.slice(0, 5));
    }
    return flat;
  }, [grouped]);

  const handleAction = useCallback(
    (id: string, category: Category) => {
      pathAtClick.current = pathname + searchParams.toString();
      setLoadingId(id);

      const [prefix, ...idParts] = id.split("-");
      const recordId = idParts.join("-");
      let targetPath = "";

      if (category === "Settings") {
        if (id === "set-profile") targetPath = `/settings#profile`;
        else if (id === "set-appearance") targetPath = `/settings#appearance`;
        else if (id === "set-security") targetPath = `/settings#security`;
      } else {
        // Map internal ID format back to SearchResultType for the route map
        const typeMap: Record<string, SearchResultType> = {
          tx: "transaction",
          bgt: "budget",
          sg: "savingsGoal",
          goal: "goal",
          med: "medicine",
          wkt: "healthWorkout",
          rev: "review",
          ntf: "notification",
          evt: "event",
          hb: "habit",
          ln: "learningItem",
        };
        const type = typeMap[prefix];

        if (type) {
          targetPath = SEARCH_ROUTE_MAP[type](recordId);
        } else {
          targetPath = CATEGORY_ROOTS[category] || "/";
        }
      }

      if (targetPath) {
        router.push(targetPath);
        if (targetPath.includes("#")) {
          setTimeout(() => {
            setLoadingId(null);
            onClose();
          }, 150);
        }
      }

      // Record search history
      const currentResult = results.find((r) => r.id === id);
      if (currentResult) {
        const updatedHistory = [
          currentResult,
          ...history.filter((h) => h.id !== id),
        ].slice(0, 5);
        setHistory(updatedHistory);
        localStorage.setItem(
          "pulse_search_history",
          JSON.stringify(updatedHistory),
        );
      }
    },
    [router, onClose, results, history, pathname, searchParams],
  );
  useEffect(() => {
    const currentPath = pathname + searchParams.toString();
    if (
      loadingId &&
      pathAtClick.current &&
      currentPath !== pathAtClick.current
    ) {
      setLoadingId(null);
      onClose();
      pathAtClick.current = "";
    }
  }, [pathname, searchParams, loadingId, onClose]);

  useEffect(() => {
    // Arrow-key navigation is a desktop keyboard affordance. On mobile the
    // drawer's rows are native tap/focus targets — attaching this listener
    // there too would make Enter on a focused row fire handleAction both
    // via this global handler and the row's own onClick/onKeyDown.
    if (!open || isMobile) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Enter") {
        if (visibleResults.length > 0) {
          const active = visibleResults[activeIndex];
          handleAction(active.id, active.category);
        }
      }
      if (e.key === "ArrowDown")
        setActiveIndex((i) => Math.min(i + 1, visibleResults.length - 1));
      if (e.key === "ArrowUp") setActiveIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, isMobile, visibleResults, onClose, activeIndex, handleAction]);

  // Keep the keyboard-highlighted row visible as activeIndex moves via arrow keys.
  useEffect(() => {
    if (!open || isMobile) return;
    document
      .getElementById(`search-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, isMobile, activeIndex]);

  useEffect(() => {
    if (!open) return;

    // On mobile the header input already holds focus (it opened search).
    const focusTimer = setTimeout(() => {
      if (!isMobile) inputRef.current?.focus();
      setActiveIndex(0);
    }, 50);

    // Defer prefetching the module routes until the open animation has
    // settled — firing 8 prefetches on the same tick the dialog starts
    // animating in competed with it for the frame budget.
    const prefetchTimer = setTimeout(() => {
      const modules = [
        "/finance",
        "/goals",
        "/health",
        "/performance",
        "/events",
        "/habits",
        "/learning",
        "/notifications",
      ];
      modules.forEach((path) => router.prefetch(path));
    }, 300);

    return () => {
      clearTimeout(focusTimer);
      clearTimeout(prefetchTimer);
    };
  }, [open, isMobile, router]);

  useEffect(() => {
    setCategoryFilter(null);
  }, [debouncedQuery]);

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem("pulse_search_history");
  };

  if (!open) return null;

  const noResults =
    corpus.length > 0 && query.trim() !== "" && results.length === 0;

  if (isMobile) {
    const hasQuery = debouncedQuery.trim() !== "";
    const matchedCategories = CATEGORY_ORDER.filter(
      (cat) => cat !== "History" && grouped.get(cat)?.length,
    );
    let rowIdx = 0;

    return (
      // Sits directly under the (still visible) app header, which hosts the
      // input — covering the page and the dock without hiding the header.
      <div
        role="dialog"
        aria-label="Search"
        data-cy="global-search-panel"
        className="fixed inset-x-0 bottom-0 top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-60 flex flex-col bg-background animate-in fade-in-0 slide-in-from-top-1 duration-200"
      >
        <div className="sr-only" aria-live="polite">
          {hasQuery
            ? `${results.length} result${results.length === 1 ? "" : "s"}`
            : ""}
        </div>

        {hasQuery && matchedCategories.length > 1 && (
          <div
            className="flex shrink-0 gap-2 overflow-x-auto no-scrollbar border-b border-border/60 px-4 py-2.5"
            role="group"
            aria-label="Filter by category"
          >
            {[null, ...matchedCategories].map((cat) => {
              const selected = categoryFilter === cat;
              const count = cat ? grouped.get(cat)!.length : results.length;
              return (
                <button
                  key={cat ?? "all"}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    "pressable flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
                    selected
                      ? "bg-foreground text-background"
                      : "bg-foreground/6 text-foreground/80",
                  )}
                >
                  {cat ?? "Top"}
                  <span
                    className={cn(
                      "tabular-nums text-[11px]",
                      selected ? "text-background/70" : "text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {corpus.length === 0 && (
            <EmptyState
              icon={Search}
              title="No data yet"
              description="Add transactions, goals, or workouts to search them here."
            />
          )}

          {corpus.length > 0 && !hasQuery && (
            <>
              {history.length > 0 && (
                <MobileSection
                  title="Recent"
                  action={
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="text-xs font-medium text-primary-emphasis"
                    >
                      Clear
                    </button>
                  }
                >
                  <div
                    id="global-search-listbox"
                    role="listbox"
                    className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-card"
                  >
                    {history.map((item) => (
                      <MobileResultRow
                        key={item.id}
                        id={`search-option-${rowIdx++}`}
                        item={item}
                        query=""
                        isLoading={item.id === loadingId}
                        onSelect={handleAction}
                      />
                    ))}
                  </div>
                </MobileSection>
              )}

              {history.length === 0 && (
                <div className="flex flex-col items-center gap-3 px-8 pt-16 text-center">
                  <div className="icon-tile size-14 rounded-2xl">
                    <Search className="size-6 text-primary-emphasis" aria-hidden="true" />
                  </div>
                  <p className="text-[0.9375rem] font-semibold text-foreground">
                    Search everything
                  </p>
                  <p className="max-w-64 text-sm leading-relaxed text-muted-foreground">
                    Find transactions, goals, habits, workouts, learning and more.
                  </p>
                  <QuickStart
                    className="mt-4"
                    onGo={(path) => {
                      router.push(path);
                      onClose();
                    }}
                  />
                </div>
              )}
            </>
          )}

          {noResults && (
            <div className="flex flex-col items-center gap-6 px-6 py-12">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-foreground/5">
                <Search className="size-6 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="space-y-1 text-center">
                <p className="text-[0.9375rem] font-semibold text-foreground">
                  No results for &ldquo;{query}&rdquo;
                </p>
                <p className="text-sm text-muted-foreground">
                  Try a different word, or create something new.
                </p>
              </div>
              <div className="grid w-full grid-cols-3 gap-2">
                {QUICK_ACTIONS.map((action) => (
                  <button
                    key={action.path}
                    onClick={() => {
                      router.push(action.path);
                      onClose();
                    }}
                    className="pressable flex flex-col items-center gap-1.5 rounded-2xl border border-border bg-card p-3 text-center"
                  >
                    <action.icon className="size-4 text-primary-emphasis" aria-hidden="true" />
                    <span className="text-xs font-medium leading-tight text-foreground">
                      {action.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasQuery && results.length > 0 && (
            <div id="global-search-listbox" role="listbox">
              {(categoryFilter ? [categoryFilter] : matchedCategories).map((cat) => {
                const allItems = grouped.get(cat) ?? [];
                const items = categoryFilter ? allItems : allItems.slice(0, 5);
                return (
                  <MobileSection
                    key={cat}
                    title={cat}
                    action={
                      !categoryFilter && allItems.length > items.length ? (
                        <button
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          className="text-xs font-medium text-primary-emphasis"
                        >
                          See all {allItems.length}
                        </button>
                      ) : (
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {allItems.length}
                        </span>
                      )
                    }
                  >
                    <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-card">
                      {items.map((item) => (
                        <MobileResultRow
                          key={item.id}
                          id={`search-option-${rowIdx++}`}
                          item={item}
                          query={debouncedQuery}
                          isLoading={item.id === loadingId}
                          onSelect={handleAction}
                        />
                      ))}
                    </div>
                  </MobileSection>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  let globalIdx = 0;

  return (
    <ResponsiveDialog open={open} onOpenChange={onClose}>
      <ResponsiveDialogContent
        className="w-full flex flex-col overflow-hidden p-0 gap-0"
        style={{ height: "78dvh" }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        {/* ── Search bar ─────────────────────────────────────────────────── */}
        <div className="flex shrink-0 items-center gap-3 border-b border-border px-5">
          <Search className="size-5 shrink-0 text-primary-emphasis" aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Search"
            aria-expanded={results.length > 0}
            aria-controls="global-search-listbox"
            aria-autocomplete="list"
            aria-activedescendant={
              visibleResults.length > 0
                ? `search-option-${activeIndex}`
                : undefined
            }
            value={query}
            onChange={(e) => {
              onQueryChange(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search transactions, goals, workouts…"
            className="h-14 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          {query && (
            <button
              onClick={() => {
                onQueryChange("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:bg-foreground/6 hover:text-foreground transition-colors"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
          <DialogClose asChild>
            <button
              data-cy="global-search-close"
              aria-label="Close search"
              className="shrink-0 rounded-lg border border-border px-2 py-1 text-[11px] font-semibold tracking-wide text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground"
            >
              ESC
            </button>
          </DialogClose>
        </div>

        {/* Announces result count changes to screen readers */}
        <div className="sr-only" aria-live="polite">
          {results.length > 0
            ? `${results.length} result${results.length === 1 ? "" : "s"}`
            : "No results"}
        </div>

        {/* ── Body — results / empty states ─────────────────────────────── */}
        <div className="flex-1 overflow-y-auto overscroll-contain min-h-0">
          {corpus.length === 0 && (
            <EmptyState
              icon={Search}
              title="No data yet"
              description="Add transactions, goals, or workouts to search them here."
            />
          )}

          {corpus.length > 0 && !query.trim() && results.length === 0 && (
            <div className="flex flex-col items-center gap-6 px-8 py-12 text-center">
              <div className="icon-tile size-14 rounded-2xl">
                <Search className="size-6 text-primary-emphasis" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">Search everything</p>
                <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                  Find transactions, goals, habits, workouts, learning and more. Or start something new:
                </p>
              </div>
              <QuickStart
                className="max-w-xl"
                onGo={(path) => {
                  router.push(path);
                  onClose();
                }}
              />
            </div>
          )}

          {noResults && (
            <div className="flex flex-col items-center gap-6 px-8 py-12 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-foreground/5">
                <Search className="size-6 text-muted-foreground" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-foreground">
                  No results for &ldquo;{query}&rdquo;
                </p>
                <p className="text-sm text-muted-foreground">Try a different word, or create something new.</p>
              </div>
              <QuickStart
                className="max-w-xl"
                onGo={(path) => {
                  router.push(path);
                  onClose();
                }}
              />
            </div>
          )}

          {results.length > 0 && (
            <div
              id="global-search-listbox"
              role="listbox"
              className="flex flex-col pb-3"
            >
              {CATEGORY_ORDER.map((cat) => {
                const allItems = grouped.get(cat);
                if (!allItems?.length) return null;

                const items = allItems.slice(0, 5);
                const countLabel =
                  allItems.length > items.length
                    ? `${items.length} of ${allItems.length}`
                    : String(allItems.length);
                const { icon: Icon, color } = categoryConfig[cat];

                return (
                  <div key={cat}>
                    {/* Category label */}
                    <div className="sticky top-0 z-10 flex items-center gap-2 glass-menu px-5 pt-3 pb-1.5">
                      <Icon className={cn("size-3.5", color)} aria-hidden="true" />
                      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        {cat}
                      </span>
                      <span className="ml-auto rounded-full bg-foreground/6 px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                        {countLabel}
                      </span>
                    </div>

                    {/* Result rows */}
                    {items.map((item) => {
                      const idx = globalIdx++;
                      const isActive = idx === activeIndex;

                      return (
                        <DesktopResultRow
                          key={item.id}
                          item={item}
                          idx={idx}
                          isActive={isActive}
                          isLoading={item.id === loadingId}
                          query={debouncedQuery}
                          onHover={setActiveIndex}
                          onSelect={handleAction}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <DialogFooter className="flex shrink-0 items-center justify-between border-t border-border bg-muted/30 px-4 py-2">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span>
              <kbd className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[11px]">
                ↑↓
              </kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[11px]">↵</kbd>{" "}
              open
            </span>
            <span>
              <kbd className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[11px]">
                ESC
              </kbd>{" "}
              close
            </span>
          </div>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {results.length} result{results.length !== 1 ? "s" : ""}
          </span>
        </DialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
