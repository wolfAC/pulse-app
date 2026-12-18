"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DateFilter } from "@/components/ui/date-filter";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { metricTypes } from "@/features/health/constants";
import { useHealth } from "@/features/health/hooks/queries";
import { formatValue } from "@/features/health/utils";
import { cn, capitalizeFirst } from "@/lib/utils";
import { healthRepo } from "@/repositories/healthRepo";
import { formatDate } from "@/utils/formatters";
import { toast } from "@/hooks/use-toast";
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pencil,
  Trash2,
} from "lucide-react";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { HealthLogsProps } from "../types";

function HealthLogEntry({
  entry,
  onEdit,
  onDelete,
  isLast,
}: {
  entry: ReturnType<typeof useHealth>["entries"][0];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  isLast: boolean;
}) {
  const config = metricTypes.find((m) => m.type === entry.type);
  const Icon = config?.icon;

  return (
    <div
      className={cn(
        "group flex min-h-14 items-center gap-3 px-3.5 py-2.5 transition-colors duration-150 ease-ios hover:bg-foreground/4",
        !isLast && "border-b border-border",
      )}
    >
      <div className="icon-tile size-8 rounded-xl">
        {Icon && <Icon className={cn("size-3.5", config?.color)} aria-hidden="true" />}
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-sm font-medium">
          {config?.label ?? entry.type}
        </span>
        {entry.notes && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {capitalizeFirst(entry.notes)}
          </p>
        )}
      </div>
      <div className="shrink-0 whitespace-nowrap text-right">
        <span className="text-sm font-semibold tracking-tight tabular-nums">
          {formatValue(entry)}
        </span>
        <span className="ml-1 text-[11px] font-medium text-muted-foreground">
          {entry.unit}
        </span>
      </div>
      <div className="ml-1 flex items-center gap-0.5 shrink-0 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        <Button
          variant="ghost"
          size="icon"
          className="size-9 rounded-lg text-muted-foreground hover:text-foreground md:size-8"
          data-cy="vital-edit-button"
          onClick={() => onEdit(entry.id)}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
          <span className="sr-only">Edit entry</span>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-9 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive md:size-8"
              data-cy="vital-delete-button"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span className="sr-only">Delete entry</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete entry?</AlertDialogTitle>
              <AlertDialogDescription>
                This {config?.label ?? entry.type} reading will be permanently
                deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-row justify-end">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                data-cy="vital-confirm-delete"
                onClick={() => onDelete(entry.id)}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

export function HealthLogs({ userEmail, isLoading }: HealthLogsProps) {
  const router = useRouter();
  const { entries } = useHealth({ userEmail });
  // With no entries at all there is nothing to filter or summarise.
  const hasData = entries.length > 0;

  const handleEdit = (id: string) => {
    router.push(`/health/vital/edit/${id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await healthRepo.deleteEntry(id);
      toast({
        title: "Entry deleted",
        description: "The health entry has been removed.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete entry",
        description:
          error instanceof Error
            ? error.message
            : "Could not delete the entry. Please try again.",
      });
    }
  };

  const [filter, setFilter] = useState<string>("all");
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [currentPage, setCurrentPage] = useState(1);
  const entriesPerPage = 10;

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      const d = new Date(e.createdAt);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const typeMatch = filter === "all" || e.type === filter;
      return monthKey === selectedMonthKey && typeMatch;
    });
  }, [entries, filter, selectedMonthKey]);

  const totalPages = Math.ceil(filteredEntries.length / entriesPerPage);

  const summaryStats = useMemo(() => {
    const uniqueTypes = new Set(filteredEntries.map((e) => e.type)).size;
    const uniqueDays = new Set(
      filteredEntries.map(
        (e) => new Date(e.createdAt).toISOString().split("T")[0],
      ),
    ).size;
    return { total: filteredEntries.length, uniqueTypes, uniqueDays };
  }, [filteredEntries]);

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
    <div className="flex h-full flex-col">
      {/* Filters */}
      {hasData && (
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto no-scrollbar">
        <DateFilter
          value={selectedMonthKey}
          onChange={(v) => {
            setSelectedMonthKey(v);
            resetPage();
          }}
          variant="month"
          dataCy="health-logs-month-filter"
          fitContent
        />

        <Select
          value={filter}
          onValueChange={(v) => {
            setFilter(v);
            resetPage();
          }}
        >
          <SelectTrigger
            aria-label="Filter by log type" data-active={filter !== "all"}
            className="h-8 data-[size=default]:h-9 w-36 min-w-0 flex-1 rounded-xl text-xs"
          >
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
      )}

      {/* Scrollable data below filters */}
      <div
        className={cn(
          "flex-1 overflow-y-auto no-scrollbar space-y-6",
          hasData && "mt-4",
          filteredEntries.length > 0 && "pb-1",
        )}
      >
        {/* Summary strip */}
        {hasData && (
        <Card className="overflow-hidden shrink-0" data-cy="summary-strip">
          <CardContent className="p-0">
            <div className="grid grid-cols-3">
              {[
                {
                  icon: Activity,
                  label: "Entries",
                  value: String(summaryStats.total),
                  iconColor: "text-primary",
                },
                {
                  icon: Layers,
                  label: "Types",
                  value: String(summaryStats.uniqueTypes),
                  iconColor: "text-chart-4",
                },
                {
                  icon: CalendarDays,
                  label: "Days",
                  value: String(summaryStats.uniqueDays),
                  iconColor: "text-info",
                },
              ].map(({ icon: Icon, label, value, iconColor }, index) => (
                <div
                  key={label}
                  className="relative flex flex-col items-center justify-center gap-1 py-3.5 text-center"
                >
                  {index > 0 && (
                    <span
                      aria-hidden
                      className="absolute inset-y-[22%] left-0 w-px bg-border"
                    />
                  )}
                  <div className="flex items-baseline justify-center gap-1.5">
                    <Icon className={cn("size-3.5", iconColor)} aria-hidden="true" />
                    <span className="text-lg font-semibold tracking-tight tabular-nums leading-none">
                      {value}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        )}
        {/* Entries */}
        {filteredEntries.length === 0 ? (
          <EmptyState
            icon={Activity}
            isLoading={isLoading}
            centered
            title="No entries found"
            description="Adjust your filters or add a new health entry to start tracking."
            action={{
              label: "Add Entry",
              onClick: () => router.push("/health/vital/add"),
            }}
          />
        ) : (
          <div className="space-y-4">
            {paginatedGrouped.map(([date, dateEntries]) => (
              <div key={date}>
                <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">
                  {formatDate(new Date(date).getTime(), {
                    includeWeekday: true,
                  })}
                </p>
                <Card className="overflow-hidden">
                  <CardContent className="p-0">
                    {dateEntries.map((entry, i) => (
                      <HealthLogEntry
                        key={entry.id}
                        entry={entry}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        isLast={i === dateEntries.length - 1}
                      />
                    ))}
                  </CardContent>
                </Card>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground tabular-nums">
              Showing {(currentPage - 1) * entriesPerPage + 1}–
              {Math.min(currentPage * entriesPerPage, filteredEntries.length)}{" "}
              of {filteredEntries.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-9 rounded-lg"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page of health logs"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-9 rounded-lg"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
                aria-label="Next page of health logs"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
