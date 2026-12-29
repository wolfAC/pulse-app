import { Plus } from "lucide-react";

interface SuggestionChipsProps {
  /** Questions to ask; tapping one sends it. */
  asks: string[];
  /** Things to create by chat; tapping one fills the box so it can be edited first. */
  creates: string[];
  onAsk: (question: string) => void;
  onCreate: (hint: string) => void;
}

const chip = "flex min-h-11 cursor-pointer items-center gap-2 bg-tint px-3.5 py-2 text-left text-[0.9375rem] font-semibold outline-none focus-visible:underline";

export function SuggestionChips({ asks, creates, onAsk, onCreate }: SuggestionChipsProps) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {asks.map((prompt) => (
        <button key={prompt} type="button" className={chip} data-cy="assistant-suggestion" onClick={() => onAsk(prompt)}>
          {prompt}
        </button>
      ))}
      {creates.map((hint) => (
        <button key={hint} type="button" className={chip} data-cy="assistant-create-hint" onClick={() => onCreate(hint)}>
          <Plus aria-hidden="true" className="size-4 shrink-0" />
          {hint}
        </button>
      ))}
    </div>
  );
}
