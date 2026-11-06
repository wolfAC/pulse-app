"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import { Switch } from "@/components/ui/switch";
import { useStatementParser } from "@/features/finance/hooks/use-statement-parser";
import {
  ContentProps,
  StatementImportStep,
  Transaction,
} from "@/features/finance/types";
import { mapCategory } from "@/lib/finance/category-mapper";
import { isDuplicateTransaction } from "@/lib/validation/duplicate-checks/transaction.validator";
import { DialogDescription, DialogTitle } from "@/src/components/ui/dialog";
import { toTimestamp } from "@/utils/date";
import {
  formatINR as formatCurrency,
  formatDuration,
} from "@/utils/formatters"; //’ Note: formatCurrency is actually formatINR now, I'll fix the import.
import type { ParsedRow } from "@/workers/statement-parser.worker";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Loader2,
  Timer,
  Upload,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { PROVIDERS } from "../constants";
import { useToast } from "@/src/hooks/use-toast";

function StatementImportStepContent({
  derivedStatementImportStep,
  parser,
  selectedProvider,
  fileName,
  parseDurationMs,
  includeSelf,
  selfRows,
  visibleRows,
  income,
  expenses,
  importedCount,
  duplicateCount,
  fileRef,
  setIncludeSelf,
  handleFile,
  onDrop,
  onBack,
  onSelectProvider, // ← new
}: ContentProps) {
  /* ── Select provider ── */
  if (derivedStatementImportStep === "select-provider") {
    return (
      <div className="space-y-3">
        {PROVIDERS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectProvider(p.id)} // ← direct, no delegation
            className="pressable flex w-full items-center gap-3 rounded-xl bg-foreground/[0.04] p-4 text-left transition-colors hover:bg-foreground/[0.07] active:bg-foreground/[0.09] focus:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-16"
          >
            <div aria-hidden="true" className="icon-tile h-10 w-10 rounded-xl text-primary-emphasis font-semibold text-lg">
              {p.icon}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{p.label}</p>
              <p className="text-xs text-muted-foreground leading-snug mt-0.5">
                {p.description}
              </p>
            </div>
          </button>
        ))}
        <p className="text-xs text-center text-muted-foreground pt-1">
          Don&apos;t see your bank?{" "}
          <span
            onClick={() => onSelectProvider("")} // ← auto-detect
            className="text-primary cursor-pointer underline underline-offset-2"
          >
            Auto-detect from PDF
          </span>
        </p>
      </div>
    );
  }

  /* ── Upload ── */
  if (derivedStatementImportStep === "upload") {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground active:text-foreground transition-colors"
        >
          <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" /> Change provider
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = "";
          }}
        />
        <div
          role="button"
          tabIndex={0}
          aria-label={`Upload${selectedProvider ? ` ${selectedProvider.label}` : ""} statement PDF`}
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileRef.current?.click();
            }
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-foreground/[0.03] px-6 py-12 text-center transition-colors hover:border-primary hover:bg-foreground/[0.06] active:bg-foreground/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <div className="icon-tile h-14 w-14 rounded-2xl text-primary-emphasis">
            <Upload aria-hidden="true" className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold">
              Drop your{selectedProvider ? ` ${selectedProvider.label}` : ""}{" "}
              statement here
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              or tap to browse · PDF only
            </p>
          </div>
        </div>
        {parser.status === "error" && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            {parser.errorMsg}
          </div>
        )}
      </div>
    );
  }

  /* ── Parsing ── */
  if (derivedStatementImportStep === "parsing") {
    return (
      <div className="flex flex-col items-center gap-5 py-8 text-center">
        <Loader2 aria-hidden="true" className="h-12 w-12 animate-spin text-primary" />
        <div>
          <p className="text-sm font-semibold">Parsing {fileName}…</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Running in background — UI stays responsive
          </p>
        </div>
        <div className="w-full max-w-xs">
          <Progress value={parser.progress} className="h-2" />
        </div>
      </div>
    );
  }

  /* ── Preview ── */
  if (derivedStatementImportStep === "preview") {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "Found", value: String(visibleRows.length), color: "" },
            {
              label: "Received",
              value: `+${formatCurrency(income)}`,
              color: "text-success",
            },
            {
              label: "Sent",
              value: `−${formatCurrency(expenses)}`,
              color: "text-destructive",
            },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              className="rounded-xl bg-foreground/[0.04] p-3 text-center"
            >
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={`text-base font-semibold tabular-nums tracking-tight mt-0.5 ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileText aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground truncate max-w-36">
              {fileName}
            </span>
            <Badge variant="secondary" className="shrink-0 text-[11px]">
              {selectedProvider?.label ?? "Auto"}
            </Badge>
          </div>
          {parseDurationMs > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
              <Timer aria-hidden="true" className="h-3 w-3" />
              {formatDuration(parseDurationMs)}
            </div>
          )}
        </div>

        {selfRows.length > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-foreground/[0.04] px-3 py-3 gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <ArrowLeftRight aria-hidden="true" className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="min-w-0">
                <Label
                  className="text-xs font-medium cursor-pointer"
                  htmlFor="self-toggle"
                >
                  Include {selfRows.length} self-transfer
                  {selfRows.length > 1 ? "s" : ""}
                </Label>
                <p className="text-xs text-muted-foreground leading-snug">
                  Transfers between your own accounts
                </p>
              </div>
            </div>
            <Switch
              id="self-toggle"
              checked={includeSelf}
              onCheckedChange={setIncludeSelf}
            />
          </div>
        )}

        <div className="max-h-[36vh] divide-y divide-border overflow-y-auto overscroll-contain rounded-xl bg-foreground/[0.04]">
          {visibleRows.map((row, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-3 px-3 py-2.5 ${
                row.type === "self"
                  ? "bg-foreground/[0.03]"
                  : ""
              }`}
            >
              <div
                className={`icon-tile h-9 w-9 rounded-xl ${
                  row.type === "income"
                    ? "text-success"
                    : row.type === "self"
                      ? "text-muted-foreground"
                      : "text-destructive"
                }`}
              >
                {row.type === "income" ? (
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                ) : row.type === "self" ? (
                  <ArrowLeftRight aria-hidden="true" className="h-4 w-4" />
                ) : (
                  <ArrowDownRight aria-hidden="true" className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {row.counterParty || "—"}
                </p>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  {row.date}
                  {row.bank ? ` · ${row.bank}` : ""}
                  {row.type === "self"
                    ? " · Self Transfer"
                    : ` · ${mapCategory(row.type, row.counterParty, row.details)}`}
                </p>
              </div>
              <span
                className={`shrink-0 text-xs font-semibold tabular-nums ${
                  row.type === "income"
                    ? "text-success"
                    : row.type === "self"
                      ? "text-muted-foreground"
                      : "text-foreground"
                }`}
              >
                {row.type === "income" ? "+" : "−"}
                {formatCurrency(row.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* ── Done ── */
  if (derivedStatementImportStep === "done") {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <div className="icon-tile h-16 w-16 rounded-2xl text-success">
          <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
        </div>
        <div>
          <p className="text-base font-semibold">Import successful!</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {importedCount > 0
              ? `${importedCount} transaction${importedCount === 1 ? "" : "s"} added${
                  duplicateCount > 0 ? `, and ${duplicateCount} duplicates were skipped` : ""
                }.`
              : duplicateCount > 0
                ? `No new transactions added. ${duplicateCount} duplicates were skipped.`
                : "No transactions were imported."}
          </p>
          {parseDurationMs > 0 && (
            <p className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground">
              <Clock aria-hidden="true" className="h-3 w-3" /> Parsed in{" "}
              {formatDuration(parseDurationMs)}
            </p>
          )}
        </div>
      </div>
    );
  }

  return null;
}

// ─── Main component ───────────────────────────────────────────────────────────

export function StatementImportDialog({
  open,
  onOpenChange,
  currentEmail,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentEmail: string;
  /** Persists the parsed transactions. The caller owns success/error feedback. */
  onImport: (transactions: Transaction[]) => Promise<void>;
}) {
  const { toast } = useToast();
  const parser = useStatementParser();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStatementImportStep] =
    useState<StatementImportStep>("select-provider");
  const [providerId, setProviderId] = useState("");
  const [fileName, setFileName] = useState("");
  const [importedCount, setImportedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [includeSelf, setIncludeSelf] = useState(false);
  const [parseStartMs, setParseStartMs] = useState(0);
  const [parseDurationMs, setParseDurationMs] = useState(0);

  const selectedProvider = PROVIDERS.find(
    (p) => p.id === (providerId || parser.detectedProvider),
  );

  const reset = () => {
    parser.reset();
    setStatementImportStep("select-provider");
    setProviderId("");
    setFileName("");
    setImportedCount(0);
    setIncludeSelf(false);
    setParseDurationMs(0);
  };

  const close = () => {
    reset();
    onOpenChange(false);
  };

  const handleFile = useCallback(
    (file: File) => {
      if (!file.name.toLowerCase().endsWith(".pdf")) return;
      setFileName(file.name);
      setStatementImportStep("parsing");
      setParseStartMs(performance.now());
      parser.parse(file, providerId || undefined);
    },
    [parser, providerId],
  );

  const derivedStatementImportStep: StatementImportStep = (() => {
    if (step === "done") return "done";
    if (parser.status === "parsing") return "parsing";
    if (parser.status === "done") {
      if (parseDurationMs === 0 && parseStartMs > 0) {
        setParseDurationMs(Math.round(performance.now() - parseStartMs));
      }
      return "preview";
    }
    if (parser.status === "error") return "upload";
    return step;
  })();

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  // ← The key fix: direct handler passed as prop, no delegation
  const handleSelectProvider = useCallback((id: string) => {
    setProviderId(id);
    setStatementImportStep("upload");
  }, []);

  const regularRows = parser.rows.filter((r) => r.type !== "self");
  const selfRows = parser.rows.filter((r) => r.type === "self");
  const visibleRows = includeSelf ? parser.rows : regularRows;

  const income = visibleRows
    .filter((r) => r.type === "income")
    .reduce((s, r) => s + r.amount, 0);
  const expenses = visibleRows
    .filter((r) => r.type !== "income")
    .reduce((s, r) => s + r.amount, 0);

  const handleImport = async () => {
    if (!currentEmail) return;
    const label = selectedProvider?.label ?? "Import";
    const source = selectedProvider?.source ?? "manual";

    const transactionsToImport = await Promise.all(
      visibleRows
        .filter((r: ParsedRow) => r.type !== "self" || includeSelf)
        .map(
          async (
            row: ParsedRow,
          ): Promise<Omit<
            Transaction,
            "id" | "updatedAt" | "syncStatus"
          > | null> => {
            const txType = (row.type === "self" ? "expense" : row.type) as
              | "income"
              | "expense";

            const amount = row.amount;
            const date = new Date(
              toTimestamp(row.date, row.time),
            ).toISOString();
            const counterParty = row.counterParty || "unknown";
            const note = `${label} – Ref: ${row.refId}`;

            // Check for duplicates before adding
            const isDup = await isDuplicateTransaction(
              amount,
              date,
              counterParty,
              note,
            );
            if (isDup) return null;

            return {
              userEmail: currentEmail as Transaction["userEmail"],
              type: txType,
              amount,
              category:
                row.type === "self"
                  ? "Other"
                  : mapCategory(txType, row.counterParty, row.details),
              note,
              counterParty,
              bankName: row.bank || selectedProvider?.label,
              account: row.bank,
              tags: [
                "imported",
                providerId || parser.detectedProvider,
                ...(row.type === "self" ? ["self-transfer"] : []),
              ],
              source: source as Transaction["source"],
              transactionDate: date,
              createdAt: date,
              deleted: false,
              sourceDevice: "web",
              syncVersion: 0,
            };
          },
        ),
    );

    const filteredTransactions = transactionsToImport.filter(
      (t): t is Transaction => t !== null,
    );

    const dupes = transactionsToImport.length - filteredTransactions.length;
    setDuplicateCount(dupes);

    if (dupes > 0) {
      toast({
        variant: "destructive",
        title: "Duplicates Skipped",
        description: `${dupes} transactions were skipped as they already exist in your records.`,
      });
    }

    try {
      await onImport(filteredTransactions);
    } catch {
      return; // the caller already showed the error; stay on the preview step
    }
    setImportedCount(filteredTransactions.length);
    setStatementImportStep("done");
  };

  const titles: Record<StatementImportStep, string> = {
    "select-provider": "Import Statement",
    upload: `Import · ${selectedProvider?.label ?? "Statement"}`,
    parsing: "Reading PDF…",
    preview: `Preview · ${selectedProvider?.label ?? "Statement"}`,
    done: "Import Complete",
  };

  const descriptions: Partial<Record<StatementImportStep, string>> = {
    "select-provider": "Choose your bank or payment app.",
    upload: `Upload your ${selectedProvider?.description ?? "statement PDF"}.`,
    preview: "Review transactions before importing.",
  };

  const footerButtons = (
    <>
      {(derivedStatementImportStep === "select-provider" ||
        derivedStatementImportStep === "upload") && (
        <Button variant="outline" className="w-full sm:w-auto" onClick={close}>
          Cancel
        </Button>
      )}
      {derivedStatementImportStep === "preview" && (
        <>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              parser.reset();
              setStatementImportStep("upload");
              setParseDurationMs(0);
            }}
          >
            Back
          </Button>
          <Button className="w-full sm:w-auto" onClick={handleImport}>
            Import {visibleRows.length} transactions
          </Button>
        </>
      )}
      {derivedStatementImportStep === "done" && (
        <>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={reset}
          >
            Import another
          </Button>
          <Button className="w-full sm:w-auto" onClick={close}>
            Done
          </Button>
        </>
      )}
    </>
  );

  const stepContent = (
    <StatementImportStepContent
      derivedStatementImportStep={derivedStatementImportStep}
      step={step}
      parser={parser}
      selectedProvider={selectedProvider}
      providerId={providerId}
      fileName={fileName}
      parseDurationMs={parseDurationMs}
      includeSelf={includeSelf}
      selfRows={selfRows}
      regularRows={regularRows}
      visibleRows={visibleRows}
      income={income}
      expenses={expenses}
      importedCount={importedCount}
      duplicateCount={duplicateCount}
      fileRef={fileRef}
      setIncludeSelf={setIncludeSelf}
      handleFile={handleFile}
      onDrop={onDrop}
      onBack={() => {
        parser.reset();
        setStatementImportStep("select-provider");
      }}
      onReset={reset}
      onSelectProvider={handleSelectProvider} // ← passed directly
    />
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <ResponsiveDialogContent className="max-h-[92dvh] flex flex-col">
        <ResponsiveDialogHeader className="text-left px-4 pt-2 pb-0">
          <DialogTitle>{titles[derivedStatementImportStep]}</DialogTitle>
          {descriptions[derivedStatementImportStep] && (
            <DialogDescription>
              {descriptions[derivedStatementImportStep]}
            </DialogDescription>
          )}
        </ResponsiveDialogHeader>
        <div className="flex-1 overflow-y-auto px-4 py-3 overscroll-contain">
          {stepContent}
        </div>
        <ResponsiveDialogFooter className="px-4 pb-6 pt-2 flex flex-col gap-2 border-t border-border">
          {footerButtons}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
