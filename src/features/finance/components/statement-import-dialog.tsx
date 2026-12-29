"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Row } from "@/components/ui/plate-parts";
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
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { toTimestamp } from "@/utils/date";
import {
  formatINR as formatCurrency,
  formatDuration,
} from "@/utils/formatters"; //’ Note: formatCurrency is actually formatINR now, I'll fix the import.
import type { ParsedRow } from "@/workers/statement-parser.worker";
import { ArrowDownRight, ArrowLeftRight, ArrowUpRight, Banknote, Landmark, Lock, Search, Upload } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { PROVIDERS, categories } from "../constants";
import { POP_BODY, SaveButton } from "./form-parts";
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
    return PROVIDERS.map((p) => (
      <Row key={p.id} icon={p.id === "gpay" ? Banknote : Landmark} title={p.label} sub={p.description} onOpen={() => onSelectProvider(p.id)} openCy={`provider-${p.id}`} />
    ));
  }

  /* ── Upload ── */
  if (derivedStatementImportStep === "upload") {
    return (
      <>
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
          className="flex cursor-pointer flex-col items-center gap-3 bg-tint px-6 py-12 text-center outline-none focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Upload aria-hidden="true" className="size-8" />
          <p className="text-[1.0625rem] font-semibold">Drop your{selectedProvider ? ` ${selectedProvider.label}` : ""} statement here</p>
          <p className="text-[0.9375rem] text-muted-foreground">or tap to browse. PDF only.</p>
        </div>
        {parser.status === "error" && <p role="alert" className="mt-3 text-destructive">{parser.errorMsg}</p>}
      </>
    );
  }

  /* ── Locked statement ── */
  if (derivedStatementImportStep === "password") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (password) onUnlock();
        }}
        data-cy="statement-password-form"
      >
        <p className="mb-3 text-muted-foreground">
          {fileName || "This statement"} is locked. The password is used only to open the file, on this device, and is not saved.
        </p>
        <Label htmlFor="statement-password" className="sr-only">Password</Label>
        <Input
          id="statement-password"
          data-cy="statement-password"
          type="password"
          autoComplete="off"
          autoFocus
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={parser.passwordIncorrect}
          aria-describedby={parser.passwordIncorrect ? "statement-password-error" : undefined}
        />
        {parser.passwordIncorrect && (
          <p id="statement-password-error" role="alert" className="mt-2 text-destructive" data-cy="statement-password-error">
            That password did not open the file. Check it and try again.
          </p>
        )}
      </form>
    );
  }

  /* ── Parsing ── */
  if (derivedStatementImportStep === "parsing") {
    return (
      <div className="py-4">
        <p className="mb-3 text-muted-foreground">Reading {fileName}. You can keep using the app.</p>
        <Progress value={parser.progress} />
      </div>
    );
  }

  /* ── Preview ── */
  if (derivedStatementImportStep === "preview") {
    return (
      <>
        <p className="text-muted-foreground">
          {fileName} from {selectedProvider?.label ?? "your bank"}. {formatCurrency(income)} came in, {formatCurrency(expenses)} went out.
          {parseDurationMs > 0 && ` Read in ${formatDuration(parseDurationMs)}.`}
        </p>

        {parser.check && (
          <p
            className={`mt-2 text-[0.9375rem] ${parser.check.ok ? "" : "text-destructive"}`}
            role={parser.check.ok ? "status" : "alert"}
            data-cy="statement-check"
            data-ok={parser.check.ok}
          >
            {parser.check.message}
          </p>
        )}

        {canSetBalance && parser.closing && (
          <div className="flex items-center justify-between gap-3 border-b border-border py-3" data-cy="statement-balance">
            <div className="min-w-0">
              <Label className="cursor-pointer text-[1.0625rem] font-semibold" htmlFor="use-balance">
                Use {formatMoney(parser.closing.amount)} as your bank balance
              </Label>
              <p className="text-[0.9375rem] text-muted-foreground">The balance after the newest row ({parser.closing.date}). The forecast starts from it.</p>
            </div>
            <Switch id="use-balance" checked={useBalance} onCheckedChange={setUseBalance} />
          </div>
        )}

        {selfRows.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-b border-border py-3">
            <div className="min-w-0">
              <Label className="cursor-pointer text-[1.0625rem] font-semibold" htmlFor="self-toggle">
                Include {selfRows.length} self-transfer{selfRows.length > 1 ? "s" : ""}
              </Label>
              <p className="text-[0.9375rem] text-muted-foreground">Transfers between your own accounts</p>
            </div>
            <Switch id="self-toggle" checked={includeSelf} onCheckedChange={setIncludeSelf} />
          </div>
        )}

        {labelGroups.length > 0 && (
          <section aria-label="Needs a label" data-cy="label-panel">
            <h3 className="mt-4 text-xl font-bold">
              {labelGroups.length} {labelGroups.length === 1 ? "person needs" : "people need"} a label
            </h3>
            <p className="text-[0.9375rem] text-muted-foreground">A statement shows only a name for these. Say what each was, or leave them as Other.</p>
            {labelGroups.slice(0, 15).map((g) => (
              <Row
                key={g.key}
                title={g.person}
                sub={[`${g.count} ${g.count === 1 ? "payment" : "payments"}`, g.out > 0 ? `${formatMoney(g.out)} out` : "", g.in > 0 ? `${formatMoney(g.in)} in` : ""].filter(Boolean).join(", ")}
                data-cy="label-row"
                data-person={g.person}
                end={
                  <Select value={choices[g.key] ?? NO_LABEL} onValueChange={(v) => setChoice(g.key, v)}>
                    <SelectTrigger className="h-11 w-40" data-cy="label-select" aria-label={`What were the payments with ${g.person}?`}>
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
                }
              />
            ))}
            {labelGroups.length > 15 && <p className="py-2 text-[0.9375rem] text-muted-foreground">{labelGroups.length - 15} more are left as Other.</p>}
            <div className="flex items-center justify-between gap-3 border-b border-border py-3">
              <Label htmlFor="remember-labels" className="cursor-pointer text-[1.0625rem] font-semibold">Remember for next time</Label>
              <Switch id="remember-labels" checked={remember} onCheckedChange={setRemember} />
            </div>
          </section>
        )}

        <h3 className="mt-4 text-xl font-bold">In this file</h3>
        {visibleRows.map((row, idx) => (
          <Row
            key={idx}
            icon={row.type === "income" ? ArrowUpRight : row.type === "self" ? ArrowLeftRight : ArrowDownRight}
            title={row.counterParty || "Unknown"}
            sub={[row.date, row.bank, row.type === "self" ? "Self Transfer" : categoryOf(row)].filter(Boolean).join(", ")}
            value={`${row.type === "income" ? "+" : "−"}${formatCurrency(row.amount)}`}
          />
        ))}
      </>
    );
  }

  /* ── Done ── */
  if (derivedStatementImportStep === "done") {
    return (
      <p className="text-xl leading-snug">
        {importedCount > 0
          ? `${importedCount} transaction${importedCount === 1 ? "" : "s"} added${duplicateCount > 0 ? `, and ${duplicateCount} duplicates were skipped` : ""}.`
          : duplicateCount > 0
            ? `No new transactions added. ${duplicateCount} duplicates were skipped.`
            : "No transactions were imported."}
      </p>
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
    "select-provider": "Where is it from?",
    upload: "Add the PDF",
    password: "Locked statement",
    parsing: "Reading the file",
    preview: `${visibleRows.length} ${visibleRows.length === 1 ? "payment" : "payments"} in this file`,
    done: "Import successful!",
  };

  const descriptions: Partial<Record<StatementImportStep, string>> = {
    "select-provider": "Pick the bank or app, then the PDF.",
    upload: selectedProvider?.description ?? "Any bank statement PDF.",
  };

  const footerButtons = {
    "select-provider": (
      <SaveButton type="button" icon={<Search aria-hidden="true" />} onClick={() => handleSelectProvider("")}>Find the bank for me</SaveButton>
    ),
    upload: (
      <>
        <SaveButton type="button" icon={<Upload aria-hidden="true" />} onClick={() => fileRef.current?.click()}>Choose the PDF</SaveButton>
        <Button
          variant="ghost"
          onClick={() => {
            parser.reset();
            setStatementImportStep("select-provider");
          }}
        >
          Change bank
        </Button>
      </>
    ),
    password: (
      <>
        <SaveButton type="button" icon={<Lock aria-hidden="true" />} onClick={handleUnlock} disabled={!password} data-cy="statement-unlock">Unlock</SaveButton>
        <Button
          variant="ghost"
          onClick={() => {
            parser.reset();
            setPassword("");
            setPendingFile(null);
            setStatementImportStep("upload");
          }}
        >
          Back
        </Button>
      </>
    ),
    parsing: null,
    preview: (
      <>
        <SaveButton type="button" onClick={handleImport}>
          Import {visibleRows.length} {visibleRows.length === 1 ? "payment" : "payments"}
        </SaveButton>
        <Button
          variant="ghost"
          onClick={() => {
            parser.reset();
            setStatementImportStep("upload");
            setParseDurationMs(0);
          }}
        >
          Back
        </Button>
      </>
    ),
    done: (
      <>
        <SaveButton type="button" onClick={close}>Done</SaveButton>
        <Button variant="ghost" onClick={reset}>Import another</Button>
      </>
    ),
  }[derivedStatementImportStep];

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
      plates={derivedStatementImportStep === "select-provider" || derivedStatementImportStep === "upload" ? "blue-pale" : "navy-pale"}
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>{titles[derivedStatementImportStep]}</DialogTitle>
          <DialogDescription className={descriptions[derivedStatementImportStep] ? undefined : "sr-only"}>
            {descriptions[derivedStatementImportStep] ?? "Import a bank statement."}
          </DialogDescription>
        </ResponsiveDialogHeader>
        <div className={POP_BODY}>{stepContent}</div>
        {footerButtons && <ResponsiveDialogFooter>{footerButtons}</ResponsiveDialogFooter>}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
