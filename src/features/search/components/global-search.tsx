"use client";

import { fmt } from "@/features/finance/utils";
import { AskAiLink } from "@/features/ai/components/ask-ai-link";
import { Button } from "@/components/ui/button";
import { BigInput } from "@/components/ui/form-card";
import { Block, Row } from "@/components/ui/plate-parts";
import {
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { useCurrentEmail } from "@/hooks/use-auth-email";
import { useBudgets, useTransactions } from "@/features/finance/hooks/queries";
import { useGoals, useSavingsGoals } from "@/features/goals/hooks/queries";
import { useHealth } from "@/features/health/hooks/queries";
import { useEvents } from "@/features/events/hooks/queries";
import { useHabits } from "@/features/habits/hooks/queries";
import { useLearningItems } from "@/features/learning/hooks/queries";
import { useNotifications } from "@/features/notifications/hooks/queries";
import { formatDate } from "@/utils/formatters";
import { Searcher } from "fast-fuzzy";
import { CalendarPlus, Loader2, Plus, Target, X } from "lucide-react";
import { useSearchParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefs } from "@/lib/prefs/usePrefs";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_ROUTE_MAP, SearchResultType } from "@/lib/search/routeMap";
import { areaFor } from "@/features/navigation/constants/areas";
import { useAreaOn } from "@/features/navigation/hooks/use-area-on";
import { categoryIcons } from "../constants";
import { Category, GlobalSearchProps, SearchResult } from "../types";
import { usePerformance } from "../../performance/hooks/queries";

const HISTORY_KEY = "pulse_search_history";

// The order categories are rendered in; `visibleResults` follows it, so the two cannot drift apart.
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
  { area: "finance", label: "Add transaction", path: "/finance/transaction/add", icon: Plus },
  { area: "events", label: "Create event", path: "/events/add", icon: CalendarPlus },
  { area: "goals", label: "Set new goal", path: "/goals/add", icon: Target },
] as const;

const areaOf = (category: Category) => areaFor(CATEGORY_ROOTS[category] ?? "/").id;

/** Bolds the first case-insensitive occurrence of the query in a result title. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const at = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (at === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark className="bg-transparent text-primary">
        {text.slice(at, at + q.length)}
      </mark>
      {text.slice(at + q.length)}
    </>
  );
}

function loadHistory(): SearchResult[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
  } catch {
    return [];
  }
}

/** The one search pop-up, on phones and desktop. Mounted only while open. */
export function GlobalSearch({ onClose }: GlobalSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 150);
  const [activeIndex, setActiveIndex] = useState(0);
  const [history, setHistory] = useState<SearchResult[]>(loadHistory);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  // "See all" of one category; typing goes back to all of them.
  const [categoryFilter, setCategoryFilter] = useState<Category | null>(null);
  const pathAtClick = useRef("");

  // ── selectors ─────────────────────────────────────────────────────────────
  const currentEmail = useCurrentEmail();
  const activeContext = usePrefs((p) => p.activeContext).data ?? "all";
  const { transactions } = useTransactions({
    userEmail: currentEmail,
    all: true,
  });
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
    const items: SearchResult[] = [];

    const sortDesc = <T extends { createdAt?: number }>(arr: T[]) =>
      [...arr].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

    sortDesc(transactions).forEach((tx) =>
      items.push({
        id: `tx-${tx.id}`,
        title: tx.counterParty || tx.category,
        subtitle: [tx.category, formatDate(tx.createdAt), tx.note !== tx.counterParty && tx.note].filter(Boolean).join(", "),
        category: "Finance",
        value: `${tx.type === "expense" ? "−" : "+"}${fmt(tx.amount)}`,
        keywords: `${tx.type} ${tx.amount}`,
      }),
    );

    budgets.forEach((b) => {
      const spent = transactions
        .filter((tx) => tx.type === "expense" && tx.category === b.category && tx.transactionDate?.slice(0, 7) === b.month)
        .reduce((n, tx) => n + tx.amount, 0);
      items.push({
        id: `bgt-${b.id}`,
        title: `${b.category} budget`,
        subtitle: `${fmt(Math.abs(b.limit - spent))} ${spent > b.limit ? "over" : "left"}, ${new Date(`${b.month}-01T00:00`).toLocaleDateString("en-GB", { month: "long" })}`,
        category: "Finance",
        value: fmt(spent),
        valueSub: `of ${fmt(b.limit)}`,
        level: b.limit ? spent / b.limit : 0,
        over: spent > b.limit,
      });
    });

    sortDesc(savingsGoals).forEach((sg) =>
      items.push({
        id: `sg-${sg.id}`,
        title: sg.title,
        subtitle: `Savings, ${fmt(sg.currentAmount)} of ${fmt(sg.targetAmount)}${sg.deadline ? `, due ${sg.deadline}` : ""}`,
        category: "Finance",
      }),
    );

    sortDesc(outcomeGoals).forEach((g) =>
      items.push({
        id: `goal-${g.id}`,
        title: g.title,
        subtitle: `${g.progress}% complete, ${g.status}, ${g.priority} priority, due ${g.dueDate}`,
        category: "Goals",
      }),
    );

    sortDesc(medicines).forEach((m) =>
      items.push({
        id: `med-${m.id}`,
        title: m.name,
        subtitle: `Medicine, ${m.dose} ${m.unit}, ${m.frequency.replace("_", " ")}`,
        category: "Health",
      }),
    );

    sortDesc(workouts).forEach((w) =>
      items.push({
        id: `wkt-${w.id}`,
        title: w.name || w.type,
        subtitle: `${w.type}, ${w.duration} min, ${w.caloriesBurned} kcal${w.distance ? `, ${w.distance} km` : ""}`,
        category: "Health",
      }),
    );

    reviews.forEach((r) =>
      items.push({
        id: `rev-${r.id}`,
        title: `${r.period.charAt(0).toUpperCase() + r.period.slice(1)} Review`,
        subtitle: `Score ${r.overallScore}/100, ${r.context === "personal" ? `Wellbeing ${r.metrics.wellbeing ?? "—"}` : `Productivity ${r.metrics.productivity ?? "—"}`}`,
        category: "Performance",
      }),
    );

    sortDesc(notifications).forEach((n) =>
      items.push({
        id: `ntf-${n.id}`,
        title: n.title,
        subtitle: n.read ? n.message : `Unread. ${n.message}`,
        category: "Notifications",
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
            return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}, ${e.category}${e.impactLevel > 3 ? ", high impact" : ""}`;
          })(),
          category: "Events",
        }),
      );

    habits.forEach((h) =>
      items.push({
        id: `hb-${h.id}`,
        title: h.name,
        subtitle: `${h.frequency} habit`,
        category: "Habits",
      }),
    );

    (learningItemsHook ?? []).forEach((l) =>
      items.push({
        id: `ln-${l.id}`,
        title: l.title,
        subtitle: `${l.type}, ${l.status}`,
        category: "Learning",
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
        title: "Profile settings",
        subtitle: "Change your name and email",
        category: "Settings",
      },
      {
        id: "set-appearance",
        title: "Appearance",
        subtitle: "Theme, primary color, and currency",
        category: "Settings",
      },
      {
        id: "set-security",
        title: "Security",
        subtitle: "Manage your PIN and authentication",
        category: "Settings",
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
            keySelector: (item) =>
              `${item.title} ${item.subtitle} ${item.keywords ?? ""}`,
            threshold: 0.6,
          })
        : null,
    [corpus],
  );

  const hasQuery = debouncedQuery.trim() !== "";
  // With nothing typed: what was opened last.
  const found = useMemo<SearchResult[]>(() => {
    if (!debouncedQuery.trim()) return history.map((h) => ({ ...h, category: "History" }));
    return searcher?.search(debouncedQuery) ?? [];
  }, [debouncedQuery, searcher, history]);

  // Only of areas that are switched on; settings and alerts always are.
  const isOn = useAreaOn();
  const results = found.filter((r) => isOn(areaOf(r.category))).slice(0, 30);

  const grouped = (() => {
    const map = new Map<Category, SearchResult[]>();
    for (const r of results) {
      const arr = map.get(r.category) ?? [];
      arr.push(r);
      map.set(r.category, arr);
    }
    return map;
  })();

  const handleAction = (id: string, category: Category) => {
      pathAtClick.current = pathname + searchParams.toString();
      setLoadingId(id);

      const [prefix, ...idParts] = id.split("-");
      const recordId = idParts.join("-");
      let targetPath = "";

      if (id.startsWith("set-")) {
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
        // The result takes the search's place in the history: Back goes to the page below.
        router.replace(targetPath);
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
          HISTORY_KEY,
          JSON.stringify(updatedHistory),
        );
      }
  };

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

  // What is rendered, in order: five of each category, or all of the chosen one.
  const shownCategories = categoryFilter ? [categoryFilter] : CATEGORY_ORDER.filter((cat) => grouped.get(cat)?.length);
  const shownOf = (cat: Category) => (categoryFilter ? (grouped.get(cat) ?? []) : (grouped.get(cat) ?? []).slice(0, 5));
  const visibleResults = shownCategories.flatMap(shownOf);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      const active = visibleResults[activeIndex];
      if (active) handleAction(active.id, active.category);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? Math.min(activeIndex + 1, visibleResults.length - 1) : Math.max(activeIndex - 1, 0);
    setActiveIndex(next);
    document.getElementById(`search-option-${next}`)?.scrollIntoView({ block: "nearest" });
  };

  // Once the pop-up has settled, so the prefetches do not compete with its opening.
  useEffect(() => {
    const timer = setTimeout(() => {
      ["/finance", "/goals", "/health", "/performance", "/events", "/habits", "/learning", "/notifications"].forEach((path) => router.prefetch(path));
    }, 300);
    return () => clearTimeout(timer);
  }, [router]);

  const clearHistory = () => {
    setHistory([]);
    localStorage.removeItem(HISTORY_KEY);
  };

  const go = (path: string) => {
    router.replace(path);
  };

  const type = (value: string) => {
    setQuery(value);
    setActiveIndex(0);
    setCategoryFilter(null);
  };

  const noResults = hasQuery && results.length === 0;
  let row = 0;

  return (
    <ResponsiveDialog open onOpenChange={onClose} asPage>
      <ResponsiveDialogContent
        data-cy="global-search-panel"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus({ preventScroll: true });
        }}
      >
        <ResponsiveDialogHeader>
          <DialogTitle>Find anything</DialogTitle>
          <DialogDescription>Payments, goals, habits and more.</DialogDescription>
        </ResponsiveDialogHeader>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-8">
          <div className="flex items-start gap-2">
            <BigInput
              ref={inputRef}
              data-cy="global-search-input"
              role="combobox"
              aria-label="Search"
              aria-expanded={visibleResults.length > 0}
              aria-controls="global-search-listbox"
              aria-autocomplete="list"
              aria-activedescendant={visibleResults.length > 0 ? `search-option-${activeIndex}` : undefined}
              autoComplete="off"
              enterKeyHint="search"
              placeholder="Search"
              value={query}
              onChange={(e) => type(e.target.value)}
              onKeyDown={onKeyDown}
            />
            {query && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Clear search"
                onClick={() => {
                  type("");
                  inputRef.current?.focus();
                }}
              >
                <X aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="sr-only" aria-live="polite">
            {hasQuery ? `${results.length} result${results.length === 1 ? "" : "s"}` : ""}
          </div>

          {noResults && (
            <div className="py-3">
              <p className="text-xl font-bold wrap-break-word">No results for &ldquo;{query}&rdquo;</p>
              <p className="text-muted-foreground">Try a different word, or create something new.</p>
            </div>
          )}

          <div id="global-search-listbox" role="listbox" aria-label="Results">
            {shownCategories.map((cat) => {
              const total = grouped.get(cat)!.length;
              const items = shownOf(cat);
              const title = cat === "History" ? "Recent" : cat;
              return (
                <Block
                  key={cat}
                  title={title}
                  role="group"
                  action={
                    cat === "History" ? (
                      <Button variant="ghost" size="sm" onClick={clearHistory}>Clear</Button>
                    ) : categoryFilter ? (
                      <Button variant="ghost" size="sm" onClick={() => type(query)}>Show all kinds</Button>
                    ) : total > items.length ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setCategoryFilter(cat);
                          setActiveIndex(0);
                        }}
                      >
                        {items.length} of {total}, see all
                      </Button>
                    ) : null
                  }
                >
                  {items.map((item) => {
                    const idx = row++;
                    const active = idx === activeIndex;
                    return (
                      <Row
                        key={item.id}
                        id={`search-option-${idx}`}
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleAction(item.id, item.category)}
                        className={active ? "cursor-pointer bg-tint shadow-[-0.625rem_0_0_var(--tint),0.625rem_0_0_var(--tint)]" : "cursor-pointer"}
                        icon={categoryIcons[item.category]}
                        title={<Highlight text={item.title} query={debouncedQuery} />}
                        sub={item.subtitle}
                        value={item.value}
                        valueSub={item.valueSub}
                        level={item.level}
                        over={item.over}
                        end={item.id === loadingId ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : undefined}
                      />
                    );
                  })}
                </Block>
              );
            })}
          </div>

          <Block title="Do something">
            {QUICK_ACTIONS.filter((action) => isOn(action.area)).map((action) => (
              <Row key={action.path} icon={action.icon} title={action.label} onOpen={() => go(action.path)} />
            ))}
            {hasQuery && <AskAiLink domain="finance" question={`What about ${debouncedQuery.trim()}?`} label={`Ask about ${debouncedQuery.trim()}`} className="min-h-12 text-base" />}
          </Block>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
