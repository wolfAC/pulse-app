"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

// On phones every Select opens as a bottom sheet (vaul drawer) instead of the
// popper dropdown. Radix still owns the value (so <SelectValue> keeps showing
// the chosen label, which it reads from a hidden render of the items); only
// the picking UI changes. Its own `open` is pinned to false and the trigger's
// open request opens the sheet instead.
type SheetContextValue = {
  value: string | undefined;
  open: boolean;
  setOpen: (open: boolean) => void;
  select: (value: string) => void;
  title: string | undefined;
  setTitle: (title: string | undefined) => void;
};

const SheetContext = React.createContext<SheetContextValue | null>(null);
// True while rendering the items inside the sheet (vs Radix's hidden copy).
const InSheetContext = React.createContext(false);

function Select({
  value,
  defaultValue,
  onValueChange,
  open,
  onOpenChange,
  disabled,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root>) {
  const isMobile = useIsMobile();
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [title, setTitle] = React.useState<string>();

  if (!isMobile) {
    return (
      <SelectPrimitive.Root
        data-slot="select"
        value={value}
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        open={open}
        onOpenChange={onOpenChange}
        disabled={disabled}
        {...props}
      />
    );
  }

  const current = value ?? internalValue;
  const changeValue = (next: string) => {
    setInternalValue(next);
    onValueChange?.(next);
  };
  const changeSheet = (next: boolean) => {
    setSheetOpen(next);
    onOpenChange?.(next);
  };

  return (
    <SheetContext.Provider
      value={{
        value: current,
        open: sheetOpen,
        setOpen: changeSheet,
        select: (next) => {
          changeValue(next);
          changeSheet(false);
        },
        title,
        setTitle,
      }}
    >
      <SelectPrimitive.Root
        data-slot="select"
        value={current}
        onValueChange={changeValue}
        open={false}
        onOpenChange={(next) => {
          if (next && !disabled) changeSheet(true);
        }}
        disabled={disabled}
        {...props}
      />
    </SheetContext.Provider>
  );
}

function SelectGroup({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
  if (React.useContext(InSheetContext)) {
    return <div role="group" data-slot="select-group" {...(props as React.ComponentProps<"div">)} />;
  }
  return <SelectPrimitive.Group data-slot="select-group" {...props} />;
}

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: "sm" | "default";
}) {
  const sheet = React.useContext(SheetContext);
  const setTitle = sheet?.setTitle;
  const ariaLabel = props["aria-label"];
  React.useEffect(() => {
    setTitle?.(ariaLabel);
  }, [setTitle, ariaLabel]);

  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "group border-input data-placeholder:text-muted-foreground [&_svg:not([class*='text-'])]:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-foreground/4 dark:hover:bg-foreground/7 flex w-full items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-sm whitespace-nowrap transition-[color,box-shadow,background-color] outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 data-[size=default]:h-14.5 data-[size=sm]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[state=open]:border-ring data-[state=open]:ring-3 data-[state=open]:ring-ring/50 data-[active=true]:border-primary/50 data-[active=true]:bg-primary/10 data-[active=true]:text-primary-emphasis",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-4 opacity-50 transition-[rotate,opacity] duration-300 ease-ios group-data-[state=open]:rotate-180 group-data-[state=open]:opacity-100" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({
  className,
  children,
  position = "popper",
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  const sheet = React.useContext(SheetContext);

  if (sheet) {
    return (
      <>
        {/* Closed Radix content: renders the items off-screen so SelectValue can read the label. */}
        <SelectPrimitive.Content position={position} {...props}>
          {children}
        </SelectPrimitive.Content>
        <Drawer open={sheet.open} onOpenChange={sheet.setOpen}>
          <DrawerContent
            data-slot="select-content"
            className={cn("max-h-[85dvh]", className)}
          >
            <DrawerHeader className="px-5 pt-2 pb-2 text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left">
              <DrawerTitle>{sheet.title ?? "Select"}</DrawerTitle>
              <DrawerDescription>Choose an option.</DrawerDescription>
            </DrawerHeader>
            <div
              role="listbox"
              aria-label={sheet.title}
              className="flex flex-col gap-1 overflow-y-auto overscroll-contain px-3 pb-4"
            >
              <InSheetContext.Provider value={true}>{children}</InSheetContext.Provider>
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        className={cn(
          "glass-options text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative z-50 max-h-(--radix-select-content-available-height) min-w-32 origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-2xl border border-border shadow-float pointer-events-auto",
          position === "popper" &&
            "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
          className,
        )}
        position={position}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn(
            "p-1.5",
            position === "popper" &&
              "h-(--radix-select-trigger-height) w-full min-w-(--radix-select-trigger-width) scroll-my-1",
          )}
        >
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
  if (React.useContext(InSheetContext)) {
    return (
      <div
        data-slot="select-label"
        className={cn("text-muted-foreground px-2 pt-2 pb-1 text-xs", className)}
        {...(props as React.ComponentProps<"div">)}
      />
    );
  }
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("text-muted-foreground px-2 py-1.5 text-xs", className)}
      {...props}
    />
  );
}

function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  const sheet = React.useContext(SheetContext);
  const inSheet = React.useContext(InSheetContext);

  if (sheet && inSheet) {
    const selected = sheet.value === props.value;
    return (
      <button
        type="button"
        role="option"
        aria-selected={selected}
        data-slot="select-item"
        data-state={selected ? "checked" : "unchecked"}
        disabled={props.disabled}
        onClick={() => sheet.select(props.value)}
        className={cn(
          "text-foreground [&_svg:not([class*='text-'])]:text-muted-foreground flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors active:bg-foreground/6 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          selected && "bg-primary/10 text-primary-emphasis font-medium",
          className,
        )}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{children}</span>
        {selected && <CheckIcon className="size-4 shrink-0 text-primary-emphasis" />}
      </button>
    );
  }

  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "focus:bg-accent/90 focus:text-accent-foreground [&_svg:not([class*='text-'])]:text-muted-foreground relative flex w-full cursor-default items-center gap-2 rounded-lg py-2 pr-8 pl-2.5 text-sm outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className,
      )}
      {...props}
    >
      <span className="absolute right-2 flex size-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-4 text-primary-emphasis" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  if (React.useContext(InSheetContext)) {
    return <div role="separator" data-slot="select-separator" className={cn("bg-border pointer-events-none mx-1 my-1 h-px", className)} />;
  }
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("bg-border pointer-events-none -mx-1 my-1 h-px", className)}
      {...props}
    />
  );
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "flex cursor-default items-center justify-center py-1",
        className,
      )}
      {...props}
    >
      <ChevronUpIcon className="size-4" />
    </SelectPrimitive.ScrollUpButton>
  );
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "flex cursor-default items-center justify-center py-1",
        className,
      )}
      {...props}
    >
      <ChevronDownIcon className="size-4" />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
