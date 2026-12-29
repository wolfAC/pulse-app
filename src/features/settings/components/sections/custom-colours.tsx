"use client";

import { useState } from "react";

import { ColourPicker } from "@/components/ui/colour-picker";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ResponsiveDialog, ResponsiveDialogContent, ResponsiveDialogHeader } from "@/components/ui/responsive-dialog";
import { Segments } from "@/components/ui/segments";
import { customPair, customValue, pairOf } from "@/lib/prefs/accents";
import { contrast } from "@/lib/prefs/colour";

const PARTS = [
  { value: "top", label: "Top" },
  { value: "below", label: "Below" },
] as const;

interface CustomColoursProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: string;
  onColorChange: (value: string) => void;
}

/** Two colours of one's own. The app wears them as soon as the finger is lifted. */
export function CustomColours({ open, onOpenChange, value, onColorChange }: CustomColoursProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <DialogTitle>Your colours</DialogTitle>
          <DialogDescription>Any two you like.</DialogDescription>
        </ResponsiveDialogHeader>
        <Inner value={value} onColorChange={onColorChange} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function Inner({ value, onColorChange }: Pick<CustomColoursProps, "value" | "onColorChange">) {
  const [part, setPart] = useState<"top" | "below">("top");
  const [draft, setDraft] = useState(() => {
    const { top, below } = pairOf(value);
    return { top, below };
  });
  const pair = customPair(draft.top, draft.below);
  const hint =
    contrast(draft.top, draft.below) < 1.6
      ? "These two are almost the same. Buttons will be hard to see."
      : contrast(draft.below, pair.ink) < 7
        ? "Small text may be hard to read on the lower colour. Try a lighter or darker one."
        : null;

  return (
    <div className="no-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-1 pb-6">
      <div className="relative h-24 font-semibold shadow-[inset_0_0_0_1px_var(--border)]" style={{ background: `linear-gradient(128deg, ${pair.top} 50%, ${pair.below} 50%)` }} data-cy="custom-preview" aria-hidden="true">
        <span className="absolute top-3 left-4" style={{ color: pair.topInk }}>Top</span>
        <span className="absolute right-4 bottom-3" style={{ color: pair.ink }}>Below</span>
      </div>
      <Segments label="Which colour" dataCy="custom-part" value={part} onValueChange={setPart} options={PARTS} />
      <ColourPicker
        key={part}
        value={draft[part]}
        onChange={(hex) => setDraft((d) => ({ ...d, [part]: hex }))}
        onCommit={(hex) => {
          const next = { ...draft, [part]: hex };
          onColorChange(customValue(next.top, next.below));
        }}
      />
      {hint && <p className="text-[0.9375rem] text-muted-foreground" data-cy="custom-hint" role="status">{hint}</p>}
    </div>
  );
}
