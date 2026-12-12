"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { usePremium } from "@/features/premium/hooks/usePremium";
import { PREMIUM_FEATURES } from "@/lib/premium";

import type { AIDomain } from "../types";

interface AskAiLinkProps {
  domain: AIDomain;
  /** The question the assistant asks as soon as it opens. */
  question: string;
  label?: string;
  className?: string;
}

/**
 * Opens the assistant on a topic with a question already asked. Only shown to people who can
 * use the assistant, so a free user is never sent to a locked page from a card.
 */
export function AskAiLink({ domain, question, label = "Ask AI", className }: AskAiLinkProps) {
  const { hasFeature } = usePremium();
  if (!hasFeature(PREMIUM_FEATURES.ADVANCED_ANALYTICS)) return null;
  const href = `/assistant?domain=${domain}&q=${encodeURIComponent(question)}`;
  return (
    <Link
      href={href}
      data-cy="ask-ai"
      data-cy-domain={domain}
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-2 hover:underline",
        className,
      )}
    >
      <Sparkles className="size-3.5" aria-hidden="true" />
      {label}
    </Link>
  );
}
