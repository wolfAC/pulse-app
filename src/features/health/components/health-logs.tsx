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
import { Badge } from "@/components/ui/badge";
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
import { useHealth } from "@/features/health/hooks/useHealth";
import { formatValue } from "@/features/health/utils";
import { cn } from "@/lib/utils";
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
}: {
  entry: ReturnType<typeof useHealth>["entries"][0];
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}) {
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
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-muted-foreground hover:text-foreground hover:bg-transparent!"
            data-cy="vital-edit-button"
            onClick={() => onEdit(entry.id)}
          >
            <Pencil className="size-3.5" />
            <span className="sr-only">Edit entry</span>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-destructive hover:bg-transparent!"
                data-cy="vital-delete-button"
              >
                <Trash2 className="size-3.5" />
                <span className="sr-only">Delete entry</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete entry?</AlertDialogTitle>
                <AlertDialogDescription>
                  This {config?.label ?? entry.type} reading will be permanently deleted.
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
      </CardContent>
    </Card>
  );
}

export function HealthLogs({ userEmail, isLoading }: HealthLogsProps) {
  const router = useRouter();
  const { entries } = useHealth({ userEmail });

  const handleEdit = (id: string) => {
    router.push(`/health/vital/edit/${id}`);
  };

  const handleDelete = async (id: string) => {
    try {
      await healthRepo.deleteEntry(id);
      toast({ title: "Entry deleted", description: "The health entry has been removed." });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to delete entry",
        description: error instanceof Error ? error.message : "Could not delete the entry. Please try again.",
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
    <div className="space-y-4">
      {/* Summary strip */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="grid grid-cols-3 divide-x divide-border">
            {[
              {
                icon: Activity,
                label: "Entries",
                value: String(summaryStats.total),
                bgColor: "bg-primary/10",
                iconColor: "text-primary",
                color: "text-foreground",
              },
              {
                icon: Layers,
                label: "Types",
                value: String(summaryStats.uniqueTypes),
                bgColor: "bg-violet-500/10",
                iconColor: "text-violet-500",
                color: "text-violet-600",
              },
              {
                icon: CalendarDays,
                label: "Days",
                value: String(summaryStats.uniqueDays),
                bgColor: "bg-blue-500/10",
                iconColor: "text-blue-500",
                color: "text-blue-600",
              },
            ].map(({ icon: Icon, label, value, bgColor, iconColor, color }) => (
              <div
                key={label}
                className="flex flex-col items-center justify-center gap-1 p-3 text-center"
              >
                <div
                  className={cn(
                    "flex size-7 items-center justify-center rounded-lg",
                    bgColor,
                  )}
                >
                  <Icon className={cn("size-3.5", iconColor)} />
                </div>
                <p className="text-[11px] text-muted-foreground leading-none">
                  {label}
                </p>
                <p className={cn("text-base font-bold leading-tight", color)}>
                  {value}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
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
          <SelectTrigger aria-label="Filter by log type" className="h-8 w-36 shrink-0 text-xs">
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
          centered
          title="No entries found"
          description="Adjust your filters or add a new health entry to start tracking."
          action={{
            label: "Add Entry",
            onClick: () => router.push("/health/vital/add"),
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
                  <HealthLogEntry
                    key={entry.id}
                    entry={entry}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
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
              aria-label="Previous page of health logs"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page of health logs"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
