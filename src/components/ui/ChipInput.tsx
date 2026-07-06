import * as React from "react";
import { X, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ChipInputProps {
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  label?: string;
  className?: string;
}

export function ChipInput({
  value,
  onChange,
  suggestions,
  placeholder = "Enter value...",
  label,
  className,
}: ChipInputProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);

  // If the value matches a suggestion, we might want to keep it expanded or show a highlight
  const isMatching = suggestions.some((s) => s.toLowerCase() === value.toLowerCase());

  return (
    <div className={cn("space-y-2.5", className)}>
      {label && (
        <Label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
          {label}
        </Label>
      )}

      <div className="relative flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-10"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="shrink-0 p-2 rounded-full hover:bg-accent transition-colors text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <div className="space-y-2">
        <button
          type="button"
          className="flex w-full items-center justify-between px-1 cursor-pointer hover:text-foreground transition-colors"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
        >
          <span className="text-xs text-muted-foreground font-medium">
            {isExpanded ? "Hide suggestions" : "Show suggestions"}
          </span>
          {isExpanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        </button>

        {isExpanded && (
          <div className="flex flex-wrap gap-2 p-1">
            {suggestions.map((suggestion) => (
              <Badge
                key={suggestion}
                asChild
                variant="outline"
                className={cn(
                  "cursor-pointer transition-all hover:bg-accent",
                  isMatching && suggestion.toLowerCase() === value.toLowerCase()
                    ? "bg-primary text-primary-foreground border-primary"
                    : "text-muted-foreground"
                )}
              >
                <button type="button" onClick={() => onChange(suggestion)}>
                  {suggestion}
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
