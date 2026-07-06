"use client";

import { DialogClose, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { DrawerClose } from "@/components/ui/drawer";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
} from "@/components/ui/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useBudgets } from "@/features/finance/hooks/useBudgets";
import { useTransactions } from "@/features/finance/hooks/useTransactions";
import { useGoals, useSavingsGoals } from "@/features/goals/hooks/useGoals";
import { useHealth } from "@/features/health/hooks/useHealth";
import { useEvents } from "@/features/events/hooks/useEvents";
import { useHabits } from "@/features/habits/hooks/useHabits";
import { useLearningItems } from "@/features/learning/hooks/useLearningItems";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { setLoading } from "@/store/slices/app";
import { formatDate } from "@/utils/formatters";
import { Searcher } from "fast-fuzzy";
import {
  ArrowRight,
  DollarSign,
  Loader2,
  Search,
  Star,
  Target,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { useSearchParams, usePathname, useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "@/store";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_ROUTE_MAP, SearchResultType } from "@/lib/search/routeMap";
import { categoryConfig } from "../constants";
import { Category, GlobalSearchProps, SearchResult } from "../types";
import { usePerformance } from "../../performance/hooks/usePerformance";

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

// Memoized so hovering a row (setActiveIndex) only re-renders the row whose
// isActive flag actually changed, not the whole results list.
const DesktopResultRow = memo(function DesktopResultRow({
  item,
  idx,
  isActive,
  isLoading,
  bg,
  onHover,
  onSelect,
}: {
  item: SearchResult;
  idx: number;
  isActive: boolean;
  isLoading: boolean;
  bg: string;
  onHover: (idx: number) => void;
  onSelect: (id: string, category: Category) => void;
}) {
  return (
    <div
      id={`search-option-${idx}`}
      role="option"
      aria-selected={isActive}
      onMouseEnter={() => onHover(idx)}
      onClick={() => onSelect(item.id, item.category)}
      className={cn(
        "flex cursor-pointer items-center gap-3 border-b border-border/40 px-4 py-3 last:border-0 transition-colors",
        isActive ? "bg-accent/10" : "hover:bg-muted/40",
      )}
    >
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
            "shrink-0 text-[10px] font-medium capitalize",
            item.badgeColor,
          )}
        >
          {item.badge}
        </Badge>
      )}
      {isLoading ? (
        <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground/50" />
      ) : (
        <ArrowRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground/30 transition-opacity",
            isActive ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
});

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 150);
  const [activeIndex, setActiveIndex] = useState(0);
  const [history, setHistory] = useState<SearchResult[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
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
  const activeContext = useSelector(
    (state: RootState) => state.app.activeContext,
  );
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
      dispatch(setLoading(true));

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
        if (targetPath.includes("#")) {
          setTimeout(() => {
            setLoadingId(null);
            dispatch(setLoading(false));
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
    [dispatch, router, onClose, results, history, pathname, searchParams],
  );
  useEffect(() => {
    const currentPath = pathname + searchParams.toString();
    if (
      loadingId &&
      pathAtClick.current &&
      currentPath !== pathAtClick.current
    ) {
      setLoadingId(null);
      dispatch(setLoading(false));
      onClose();
      pathAtClick.current = "";
    }
  }, [pathname, searchParams, loadingId, dispatch, onClose]);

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

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
      setQuery("");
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
  }, [open, router]);

  if (!open) return null;

  let globalIdx = 0;

  return (
    <ResponsiveDialog open={open} onOpenChange={onClose}>
      <ResponsiveDialogContent
        className="w-full flex flex-col overflow-hidden p-0 gap-0"
        style={{ height: isMobile ? "100lvh" : "78dvh" }}
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        {/* ── Search bar ─────────────────────────────────────────────────── */}
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted-foreground/40" />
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
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder={
              isMobile ? "Search…" : "Search transactions, goals, workouts…"
            }
            className={cn(
              "flex-1 bg-transparent text-foreground placeholder:text-muted-foreground/40 outline-none",
              isMobile ? "h-14 text-base" : "h-12 text-sm",
            )}
          />
          {query && (
            <button
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-full p-1 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              <X className="size-3.5" />
            </button>
          )}
          {isMobile ? (
            <DrawerClose asChild>
              <button
                data-cy="global-search-close"
                className="shrink-0 text-sm font-medium text-primary ml-1 px-1 py-1"
              >
                Cancel
              </button>
            </DrawerClose>
          ) : (
            <DialogClose asChild>
              <button
                data-cy="global-search-close"
                className="shrink-0 rounded-sm p-1 text-muted-foreground/60 hover:text-muted-foreground transition-colors"
              >
                <X className="size-4" />
              </button>
            </DialogClose>
          )}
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

          {corpus.length > 0 && query.trim() !== "" && results.length === 0 && (
            <div className="flex flex-col items-center py-10 px-6 gap-6">
              <div className="text-center space-y-1">
                <p className="text-sm font-medium text-foreground">
                  No results for &ldquo;{query}&rdquo;
                </p>
                <p className="text-xs text-muted-foreground">
                  Try a different search term
                </p>
              </div>
              <div
                className={cn(
                  "w-full gap-2",
                  isMobile ? "grid grid-cols-3" : "grid grid-cols-1 max-w-xs",
                )}
              >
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
                    className={cn(
                      "rounded-xl border border-border transition-colors",
                      isMobile
                        ? "flex flex-col items-center gap-1.5 p-3 text-center active:bg-muted/60"
                        : "flex items-center gap-3 p-3 text-left hover:bg-muted/50",
                    )}
                  >
                    <action.icon className="size-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-foreground leading-tight">
                      {action.label}
                    </span>
                    {!isMobile && (
                      <ArrowRight className="ml-auto size-3.5 text-muted-foreground/30" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.length > 0 && (
            <div
              id="global-search-listbox"
              role="listbox"
              className="flex flex-col pb-2"
            >
              {CATEGORY_ORDER.map((cat) => {
                const allItems = grouped.get(cat);
                if (!allItems?.length) return null;

                const items = allItems.slice(0, 5);
                const countLabel =
                  allItems.length > items.length
                    ? `${items.length} of ${allItems.length}`
                    : String(allItems.length);
                const { icon: Icon, color, bg } = categoryConfig[cat];

                return (
                  <div key={cat}>
                    {/* Category label */}
                    {isMobile ? (
                      <div className="flex items-center gap-1.5 px-4 pt-4 pb-1.5">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                          {cat}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {countLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-border bg-muted/50 px-4 py-2">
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
                          {countLabel}
                        </span>
                      </div>
                    )}

                    {/* Result rows */}
                    {items.map((item) => {
                      const idx = globalIdx++;
                      const isActive = idx === activeIndex;

                      if (isMobile) {
                        return (
                          <button
                            key={item.id}
                            id={`search-option-${idx}`}
                            role="option"
                            aria-selected={isActive}
                            onClick={() => handleAction(item.id, item.category)}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-muted/60 transition-colors"
                          >
                            <div
                              className={cn(
                                "flex size-8 shrink-0 items-center justify-center rounded-xl",
                                bg,
                              )}
                            >
                              <Icon className={cn("size-3.5", color)} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-1.5 min-w-0">
                                <p className="truncate text-sm font-medium text-foreground">
                                  {item.title}
                                </p>
                                {item.badge && (
                                  <span
                                    className={cn(
                                      "shrink-0 text-[10px]",
                                      item.badgeColor ??
                                        "text-muted-foreground",
                                    )}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-xs text-muted-foreground mt-0.5">
                                {item.subtitle}
                              </p>
                            </div>
                            {item.id === loadingId && (
                              <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground/50" />
                            )}
                          </button>
                        );
                      }

                      return (
                        <DesktopResultRow
                          key={item.id}
                          item={item}
                          idx={idx}
                          isActive={isActive}
                          isLoading={item.id === loadingId}
                          bg={bg}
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

        {/* ── Footer — desktop only ──────────────────────────────────────── */}
        {!isMobile && (
          <DialogFooter className="flex shrink-0 items-center justify-between border-t border-border bg-muted/30 px-4 py-2">
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              <span>
                <kbd className="font-mono rounded bg-border px-1 py-0.5">
                  ↑↓
                </kbd>{" "}
                navigate
              </span>
              <span>
                <kbd className="font-mono rounded bg-border px-1 py-0.5">↵</kbd>{" "}
                open
              </span>
              <span>
                <kbd className="font-mono rounded bg-border px-1 py-0.5">
                  ESC
                </kbd>{" "}
                close
              </span>
            </div>
            <span className="text-[10px] text-muted-foreground">
              {results.length} result{results.length !== 1 ? "s" : ""}
            </span>
          </DialogFooter>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
