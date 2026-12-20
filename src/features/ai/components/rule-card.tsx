"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CHAT_CARD_FIELDS } from "./chat-card-fields";
import { Label } from "@/components/ui/label";

import type { RuleStatus } from "../hooks/use-assistant-chat";
import type { RuleProposal } from "../utils/rule-learning";
import { ruleKindLabel } from "../utils/rules";

interface RuleCardProps {
  id: string;
  rule: RuleProposal;
  status: RuleStatus;
  error?: string;
  /** One line describing the rule, shown once it is saved or dismissed and under the title. */
  summary: string;
  /** What the same name is saved as today, when it is already a rule. */
  existing?: string;
  onChange: (rule: RuleProposal) => void;
  onSave: () => void;
  onDismiss: () => void;
}

/** Presentational: shows the rule the assistant understood. It never saves by itself. */
export function RuleCard({ id, rule, status, error, summary, existing, onChange, onSave, onDismiss }: RuleCardProps) {
  const [editing, setEditing] = useState(false);

  if (status === "saved" || status === "dismissed") {
    return (
      <p className="text-xs text-muted-foreground" data-cy="rule-result" data-cy-status={status}>
        {status === "saved" ? "Saved rule: " : "Not saved: "}
        {summary}
      </p>
    );
  }

  const busy = status === "saving";
  const same = existing !== undefined && existing.toLowerCase() === rule.content.trim().toLowerCase();

  return (
    <div className={cn("space-y-2 rounded-xl border bg-background p-3", CHAT_CARD_FIELDS)} data-cy="rule-card">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{ruleKindLabel(rule.kind)}</p>
      {editing ? (
        <div className="grid grid-cols-1 gap-2">
          <div className="space-y-1">
            <Label htmlFor={`${id}-subject`}>{rule.kind === "alias" ? "When I say" : "Name"}</Label>
            <Input
              id={`${id}-subject`}
              data-cy="rule-subject"
              value={rule.subject}
              disabled={busy}
              onChange={(e) => onChange({ ...rule, subject: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${id}-content`}>{rule.kind === "alias" ? "I mean" : "Value"}</Label>
            <Input
              id={`${id}-content`}
              data-cy="rule-content"
              value={rule.content}
              disabled={busy}
              onChange={(e) => onChange({ ...rule, content: e.target.value })}
            />
          </div>
        </div>
      ) : (
        <p className="text-sm" data-cy="rule-summary">
          {summary}
        </p>
      )}
      {existing !== undefined && !same && (
        <p className="text-xs text-muted-foreground" data-cy="rule-replaces">
          This replaces: {existing}
        </p>
      )}
      {same && (
        <p className="text-xs text-muted-foreground" data-cy="rule-same">
          You already have this rule.
        </p>
      )}
      {error && (
        <p className="text-xs text-destructive" role="alert" data-cy="rule-error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" data-cy="rule-save" disabled={busy} onClick={onSave}>
          {busy ? "Saving…" : "Save rule"}
        </Button>
        <Button size="sm" variant="outline" data-cy="rule-edit" disabled={busy} onClick={() => setEditing((e) => !e)}>
          {editing ? "Done" : "Edit"}
        </Button>
        <Button size="sm" variant="ghost" data-cy="rule-dismiss" disabled={busy} onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
