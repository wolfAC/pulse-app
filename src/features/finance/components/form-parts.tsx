"use client";

/** The pieces the finance pop-ups share. */
import { Check, Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { cn } from "@/lib/utils";

/** The scrolling body of a pop-up, under its two plates. */
export const POP_BODY = "no-scrollbar min-h-0 flex-1 overflow-y-auto px-5";

const symbolOf = (currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? currency;

/** The answer to "How much?": the amount in the size of the question. */
export function AmountInput({ currency, className, ...props }: React.ComponentProps<typeof CurrencyInput> & { currency: string }) {
  return (
    <div className="-mt-1 mb-1 flex shrink-0 items-center gap-0.5 text-[3.5rem] leading-none font-bold tracking-[-0.055em]">
      <span aria-hidden="true">{symbolOf(currency)}</span>
      <CurrencyInput
        {...props}
        currency={currency}
        hideSymbol
        placeholder="0"
        className={cn("h-17 min-w-0 flex-1 bg-transparent px-0 text-[3.5rem] font-bold tracking-[-0.055em] caret-current shadow-none! placeholder:text-foreground/35 md:text-[3.5rem]", className)}
      />
    </div>
  );
}

export function FieldError({ id, message }: { id?: string; message?: string }) {
  return message ? <p id={id} role="alert" className="text-[0.9375rem] text-destructive">{message}</p> : null;
}

/** The main button of a pop-up. */
export function SaveButton({ children, icon = <Check aria-hidden="true" />, ...props }: React.ComponentProps<typeof Button>) {
  return <Button size="lg" type="submit" icon={icon} {...props}>{children}</Button>;
}

/** A quiet button under the main one that asks before it deletes. */
export function DeleteButton({ label, title, description, onConfirm, dataCy, confirmCy = `${dataCy}-confirm` }: { label: string; title: string; description: string; onConfirm: () => void; dataCy: string; confirmCy?: string }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" data-cy={dataCy}><Trash2 aria-hidden="true" className="size-4" />{label}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction tone="danger" onClick={onConfirm} data-cy={confirmCy}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
