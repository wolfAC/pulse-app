"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { metricTypes, MONTHS } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/useHealth";
import { formatValue } from "@/features/health/utils";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/formatters";
import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HealthLogsProps } from "../types";

function HealthLogEntry({ entry }: { entry: ReturnType<typeof useHealth>["entries"][0] }) {
  const config = metricTypes.find((m) => m.type === entry.type);
  const Icon = config?.icon;

  return (
    <Card className="hover:border-primary/30 transition-colors">
      <CardContent className="flex items-center gap-3 p-3">
        <div
          className={cn(
            "flex size-9 items-center justify-center rounded-lg shrink-0",
            config?.bgColor,
          )}
        >
          {Icon && <Icon className={cn("size-4", config?.color)} />}
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium">
            {config?.label ?? entry.type}
          </span>
          {entry.notes && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {entry.notes}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-sm font-semibold tabular-nums">
            {formatValue(entry)}
          </span>
          <Badge variant="secondary" className="text-xs font-normal">
            {entry.unit}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

export function HealthLogs({ userEmail, isLoading }: HealthLogsProps) {
  const router = useRouter();
  const { entries } = useHealth({ userEmail });

  const [filter, setFilter] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>(
    new Date().getFullYear().toString(),
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().getMonth().toString(),
  );
  const [currentPage, setCurrentPage] = useState(1);
  const entriesPerPage = 10;

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      const date = new Date(e.createdAt);
      const yearMatch = date.getFullYear().toString() === selectedYear;
      const monthMatch = date.getMonth().toString() === selectedMonth;
      const typeMatch = filter === "all" || e.type === filter;
      return yearMatch && monthMatch && typeMatch;
    });
  }, [entries, filter, selectedYear, selectedMonth]);

  const totalPages = Math.ceil(filteredEntries.length / entriesPerPage);

  const paginatedGrouped = useMemo(() => {
    const page = filteredEntries.slice(
      (currentPage - 1) * entriesPerPage,
      currentPage * entriesPerPage,
    );
    const groups: Record<string, typeof page> = {};
    page.forEach((e) => {
      const d = new Date(e.createdAt).toISOString().split("T")[0];
      if (!groups[d]) groups[d] = [];
      groups[d].push(e);
    });
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries, currentPage]);

  const resetPage = () => setCurrentPage(1);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <Select
          value={selectedYear}
          onValueChange={(v) => { setSelectedYear(v); resetPage(); }}
        >
          <SelectTrigger className="h-8 w-24 shrink-0 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 5 }, (_, i) => {
              const year = new Date().getFullYear() - i;
              return (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>

        <Select
          value={selectedMonth}
          onValueChange={(v) => { setSelectedMonth(v); resetPage(); }}
        >
          <SelectTrigger className="h-8 w-32 shrink-0 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((month, i) => (
              <SelectItem key={month} value={i.toString()}>
                {month}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filter}
          onValueChange={(v) => { setFilter(v); resetPage(); }}
        >
          <SelectTrigger className="h-8 w-36 shrink-0 text-xs">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {metricTypes.map((m) => (
              <SelectItem key={m.type} value={m.type}>
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Entries */}
      {filteredEntries.length === 0 ? (
        <EmptyState
          icon={Activity}
          isLoading={isLoading}
          title="No entries found"
          description="Adjust your filters or add a new health entry to start tracking."
          action={{
            label: "Add Entry",
            onClick: () => router.push("/health/add"),
          }}
        />
      ) : (
        <div className="space-y-6">
          {paginatedGrouped.map(([date, dateEntries]) => (
            <div key={date} className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                {formatDate(new Date(date).getTime(), { includeWeekday: true })}
              </p>
              <div className="space-y-2">
                {dateEntries.map((entry) => (
                  <HealthLogEntry key={entry.id} entry={entry} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-muted-foreground">
            Showing {(currentPage - 1) * entriesPerPage + 1}–
            {Math.min(currentPage * entriesPerPage, filteredEntries.length)} of{" "}
            {filteredEntries.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
