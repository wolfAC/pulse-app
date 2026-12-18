"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from "@/components/ui/responsive-dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useDebts, useLoans } from "@/features/finance/hooks/queries";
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
  Lock,
  Timer,
  Upload,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { PROVIDERS, categories } from "../constants";
import { formatMoney } from "../utils/money";
import { todayLocal } from "../utils/recurrence";
import {
  NO_LABEL,
  applyChoice,
  choiceValue,
  groupPeople,
  parseChoice,
  personKey,
  type LabelRow,
} from "../utils/transfer-labels";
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
  password,
  setPassword,
  onUnlock,
  labelGroups,
  choices,
  setChoice,
  remember,
  setRemember,
  loans,
  debts,
  categoryOf,
  canSetBalance,
  useBalance,
  setUseBalance,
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
            data-cy={`provider-${p.id}`}
            className="pressable flex w-full items-center gap-3 rounded-xl bg-foreground/4 p-4 text-left transition-colors hover:bg-foreground/7 active:bg-foreground/9 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring min-h-16"
          >
            <div aria-hidden="true" className="icon-tile size-10 rounded-xl text-primary-emphasis font-semibold text-lg">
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
          <ChevronLeft aria-hidden="true" className="size-3.5" /> Change provider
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
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-foreground/3 px-6 py-12 text-center transition-colors hover:border-primary hover:bg-foreground/6 active:bg-foreground/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <div className="icon-tile size-14 rounded-2xl text-primary-emphasis">
            <Upload aria-hidden="true" className="size-6" />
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
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {parser.errorMsg}
          </div>
        )}
      </div>
    );
  }

  /* ── Locked statement ── */
  if (derivedStatementImportStep === "password") {
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (password) onUnlock();
        }}
        data-cy="statement-password-form"
      >
        <div className="flex items-start gap-3 rounded-xl bg-foreground/4 p-4">
          <Lock aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div className="text-sm">
            <p className="font-medium">{fileName || "This statement"} is locked</p>
            <p className="mt-1 text-xs text-muted-foreground leading-snug">
              Enter its password to read it. The password is used only to open the file, on this device, and is not saved.
            </p>
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="statement-password">Password</Label>
          <Input
            id="statement-password"
            data-cy="statement-password"
            type="password"
            autoComplete="off"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={parser.passwordIncorrect}
            aria-describedby={parser.passwordIncorrect ? "statement-password-error" : undefined}
          />
          {parser.passwordIncorrect && (
            <p id="statement-password-error" role="alert" className="text-xs text-destructive" data-cy="statement-password-error">
              That password did not open the file. Check it and try again.
            </p>
          )}
        </div>
      </form>
    );
  }

  /* ── Parsing ── */
  if (derivedStatementImportStep === "parsing") {
    return (
      <div className="flex flex-col items-center gap-5 py-8 text-center">
        <Loader2 aria-hidden="true" className="size-12 animate-spin text-primary" />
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
              className="rounded-xl bg-foreground/4 p-3 text-center"
            >
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className={`text-base font-semibold tabular-nums tracking-tight mt-0.5 ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {parser.check && (
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs leading-snug ${parser.check.ok ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
            role={parser.check.ok ? "status" : "alert"}
            data-cy="statement-check"
            data-ok={parser.check.ok}
          >
            {parser.check.ok ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" /> : <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
            <span>{parser.check.message}</span>
          </div>
        )}

        {canSetBalance && parser.closing && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-foreground/4 px-3 py-3" data-cy="statement-balance">
            <div className="min-w-0">
              <Label className="text-xs font-medium cursor-pointer" htmlFor="use-balance">
                Use {formatMoney(parser.closing.amount)} as your bank balance
              </Label>
              <p className="text-xs text-muted-foreground leading-snug">The balance after the newest row ({parser.closing.date}). It is the starting point for the forecast.</p>
            </div>
            <Switch id="use-balance" checked={useBalance} onCheckedChange={setUseBalance} />
          </div>
        )}

        {labelGroups.length > 0 && (
          <details open className="rounded-xl bg-foreground/4 px-3 py-3" data-cy="label-panel">
            <summary className="cursor-pointer select-none text-xs font-medium">
              Needs a label · {labelGroups.length} {labelGroups.length === 1 ? "person" : "people"}
            </summary>
            <p className="mt-2 text-xs text-muted-foreground leading-snug">
              A bank statement shows only a name for these, not what the payment was for. Say what each was, or leave them as Other. Nothing is assumed.
            </p>
            <div className="mt-3 space-y-2">
              {labelGroups.slice(0, 15).map((g) => (
                <div key={g.key} className="flex items-center justify-between gap-3" data-cy="label-row" data-person={g.person}>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{g.person}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {g.count} {g.count === 1 ? "payment" : "payments"}
                      {g.out > 0 ? ` · ${formatMoney(g.out)} out` : ""}
                      {g.in > 0 ? ` · ${formatMoney(g.in)} in` : ""}
                    </p>
                  </div>
                  <Select value={choices[g.key] ?? NO_LABEL} onValueChange={(v) => setChoice(g.key, v)}>
                    <SelectTrigger className="h-8 w-44 shrink-0 text-xs" data-cy="label-select" aria-label={`What were the payments with ${g.person}?`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_LABEL}>Leave as Other</SelectItem>
                      <SelectGroup>
                        <SelectLabel>Category</SelectLabel>
                        {(g.out > 0 ? categories.expense : categories.income)
                          .filter((c) => c !== "Other" && c !== "Other Income")
                          .map((c) => (
                            <SelectItem key={c} value={choiceValue({ kind: "category", category: c })}>{c}</SelectItem>
                          ))}
                      </SelectGroup>
                      {g.out > 0 && loans.filter((l) => l.status === "active").length > 0 && (
                        <SelectGroup>
                          <SelectLabel>Loan payment</SelectLabel>
                          {loans.filter((l) => l.status === "active").map((l) => (
                            <SelectItem key={l.id} value={choiceValue({ kind: "loan", id: l.id })}>{l.title}</SelectItem>
                          ))}
                        </SelectGroup>
                      )}
                      {debts.filter((d) => !d.writtenOff && (d.direction === "owed_to_me" ? g.in > 0 : g.out > 0)).length > 0 && (
                        <SelectGroup>
                          <SelectLabel>Money owed</SelectLabel>
                          {debts
                            .filter((d) => !d.writtenOff && (d.direction === "owed_to_me" ? g.in > 0 : g.out > 0))
                            .map((d) => (
                              <SelectItem key={d.id} value={choiceValue({ kind: "debt", id: d.id })}>
                                {d.person} ({d.direction === "owed_to_me" ? "owes you" : "you owe"})
                              </SelectItem>
                            ))}
                        </SelectGroup>
                      )}
                    </SelectContent>
                  </Select>
                </div>
              ))}
              {labelGroups.length > 15 && <p className="text-[11px] text-muted-foreground">{labelGroups.length - 15} more are left as Other.</p>}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <Switch id="remember-labels" checked={remember} onCheckedChange={setRemember} />
              <Label htmlFor="remember-labels" className="text-xs cursor-pointer">Remember the categories I pick for next time</Label>
            </div>
          </details>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileText aria-hidden="true" className="size-3.5 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground truncate max-w-36">
              {fileName}
            </span>
            <Badge variant="secondary" className="shrink-0 text-[11px]">
              {selectedProvider?.label ?? "Auto"}
            </Badge>
          </div>
          {parseDurationMs > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
              <Timer aria-hidden="true" className="size-3" />
              {formatDuration(parseDurationMs)}
            </div>
          )}
        </div>

        {selfRows.length > 0 && (
          <div className="flex items-center justify-between rounded-xl bg-foreground/4 px-3 py-3 gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <ArrowLeftRight aria-hidden="true" className="size-4 text-muted-foreground shrink-0" />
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

        <div className="max-h-[36vh] divide-y divide-border overflow-y-auto overscroll-contain rounded-xl bg-foreground/4">
          {visibleRows.map((row, idx) => (
            <div
              key={idx}
              className={`flex items-center gap-3 px-3 py-2.5 ${
                row.type === "self"
                  ? "bg-foreground/3"
                  : ""
              }`}
            >
              <div
                className={`icon-tile size-9 rounded-xl ${
                  row.type === "income"
                    ? "text-success"
                    : row.type === "self"
                      ? "text-muted-foreground"
                      : "text-destructive"
                }`}
              >
                {row.type === "income" ? (
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                ) : row.type === "self" ? (
                  <ArrowLeftRight aria-hidden="true" className="size-4" />
                ) : (
                  <ArrowDownRight aria-hidden="true" className="size-4" />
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
                    : ` · ${categoryOf(row)}`}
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
        <div className="icon-tile size-16 rounded-2xl text-success">
          <CheckCircle2 aria-hidden="true" className="size-8" />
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
              <Clock aria-hidden="true" className="size-3" /> Parsed in{" "}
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
  categoryRules = {},
  onRememberRules,
  onSetBalance,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentEmail: string;
  /** Persists the parsed transactions. The caller owns success/error feedback. */
  onImport: (transactions: Transaction[]) => Promise<void>;
  /** The user's saved "payee means category" rules, applied to the rows before they are labelled by hand */
  categoryRules?: Record<string, string>;
  /** Saves the categories the user chose for people, so the next statement needs no labelling. The caller owns feedback. */
  onRememberRules?: (rules: { subject: string; category: string }[]) => Promise<void>;
  /** Saves the balance after the newest row as the bank balance, when the user agreed. The caller owns feedback. */
  onSetBalance?: (amount: number, asOf: string) => Promise<void>;
}) {
  const { toast } = useToast();
  const parser = useStatementParser();
  const { loans } = useLoans(currentEmail);
  const { debts } = useDebts(currentEmail);
  const fileRef = useRef<HTMLInputElement>(null);
  // A locked statement: the file waits here while the password is asked for. The password is kept only
  // while it is being typed and is cleared as soon as it has been handed to the reader.
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [remember, setRemember] = useState(true);
  const [useBalance, setUseBalance] = useState(true);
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
    setPendingFile(null);
    setPassword("");
    setChoices({});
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
      setPendingFile(file);
      setPassword("");
      setChoices({});
      setStatementImportStep("parsing");
      setParseStartMs(performance.now());
      parser.parse(file, providerId || undefined);
    },
    [parser, providerId],
  );

  /** Tries the typed password on the waiting file, then forgets it. */
  const handleUnlock = () => {
    if (!pendingFile || !password) return;
    const typed = password;
    setPassword("");
    setStatementImportStep("parsing");
    setParseStartMs(performance.now());
    parser.parse(pendingFile, providerId || undefined, typed);
  };

  const derivedStatementImportStep: StatementImportStep = (() => {
    if (step === "done") return "done";
    if (parser.status === "parsing") return "parsing";
    if (parser.status === "password") return "password";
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

  /** The category a row gets before the user labels anything: their saved rule, else the keywords. */
  const baseCategory = (row: ParsedRow): string => {
    if (row.type === "self") return "Other";
    return categoryRules[personKey(row.counterParty)] ?? mapCategory(row.type, row.counterParty, row.details);
  };
  const selfRows = parser.rows.filter((r) => r.type === "self");
  const visibleRows = includeSelf ? parser.rows : regularRows;

  const categoryOf = (row: ParsedRow): string =>
    applyChoice(parseChoice(choices[personKey(row.counterParty)]), { type: row.type }, debts).category ?? baseCategory(row);

  // Person-to-person payments nothing recognised: grouped so each person can be labelled once.
  const labelRows: LabelRow[] = visibleRows.map((r) => ({ counterParty: r.counterParty, type: r.type, amount: r.amount, category: baseCategory(r) }));
  const labelGroups = groupPeople(labelRows);

  const income = visibleRows
    .filter((r) => r.type === "income")
    .reduce((s, r) => s + r.amount, 0);
  const expenses = visibleRows
    .filter((r) => r.type !== "income")
    .reduce((s, r) => s + r.amount, 0);

  const handleImport = async () => {
    if (!currentEmail) return;
    const bankLabel = selectedProvider?.label ?? "Import";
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
            const note = `${bankLabel} – Ref: ${row.refId}`;
            // What the user said these payments were (a category, a loan, or money owed), if anything.
            const label = applyChoice(parseChoice(choices[personKey(row.counterParty)]), { type: row.type }, debts);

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
              category: label.category ?? baseCategory(row),
              loanId: label.loanId,
              debtId: label.debtId,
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

    // Remember the categories picked for people, so the next statement needs no labelling.
    if (remember && onRememberRules) {
      const rules = labelGroups.flatMap((g) => {
        const choice = parseChoice(choices[g.key]);
        return choice?.kind === "category" ? [{ subject: g.person, category: choice.category }] : [];
      });
      if (rules.length > 0) {
        try {
          await onRememberRules(rules);
        } catch {
          // the caller showed the error; the import itself is already saved
        }
      }
    }
    // Offer the newest balance to the forecast (only the user's own switch decides).
    if (useBalance && parser.closing && onSetBalance) {
      try {
        await onSetBalance(parser.closing.amount, todayLocal(new Date(toTimestamp(parser.closing.date, "12:00 AM"))));
      } catch {
        // the caller showed the error
      }
    }
    setPassword("");
    setPendingFile(null);
    setStatementImportStep("done");
  };

  const titles: Record<StatementImportStep, string> = {
    "select-provider": "Import Statement",
    upload: `Import · ${selectedProvider?.label ?? "Statement"}`,
    password: "Locked statement",
    parsing: "Reading PDF…",
    preview: `Preview · ${selectedProvider?.label ?? "Statement"}`,
    done: "Import Complete",
  };

  const descriptions: Partial<Record<StatementImportStep, string>> = {
    "select-provider": "Choose your bank or payment app.",
    upload: `Upload your ${selectedProvider?.description ?? "statement PDF"}.`,
    password: "This PDF is password protected.",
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
      {derivedStatementImportStep === "password" && (
        <>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => {
              parser.reset();
              setPassword("");
              setPendingFile(null);
              setStatementImportStep("upload");
            }}
          >
            Back
          </Button>
          <Button className="w-full sm:w-auto" onClick={handleUnlock} disabled={!password} data-cy="statement-unlock">
            Unlock
          </Button>
        </>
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
      password={password}
      setPassword={setPassword}
      onUnlock={handleUnlock}
      labelGroups={labelGroups}
      choices={choices}
      setChoice={(key, value) => setChoices((prev) => ({ ...prev, [key]: value }))}
      remember={remember}
      setRemember={setRemember}
      loans={loans}
      debts={debts}
      categoryOf={categoryOf}
      canSetBalance={!!onSetBalance}
      useBalance={useBalance}
      setUseBalance={setUseBalance}
    />
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <ResponsiveDialogContent className="max-h-[92dvh] md:max-h-[74dvh] flex flex-col">
        <ResponsiveDialogHeader className="items-center shrink-0 border-b border-border px-6 pt-4 pb-4 text-center!">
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
        <ResponsiveDialogFooter className="px-4 py-6 flex flex-col gap-2 border-t border-border">
          {footerButtons}
        </ResponsiveDialogFooter>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
