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
        "group flex w-full cursor-pointer items-center justify-between gap-2 bg-tint px-4 py-2 text-[1.0625rem] font-medium whitespace-nowrap outline-none transition-shadow focus-visible:shadow-[inset_0_-3px_0_var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:shadow-[inset_0_-3px_0_var(--over)] data-placeholder:text-muted-foreground data-[size=default]:h-13.5 data-[size=sm]:h-11 data-[size=sm]:px-3 data-[size=sm]:text-[0.9375rem] data-[active=true]:bg-foreground data-[active=true]:text-background data-[state=open]:shadow-[inset_0_-3px_0_var(--ring)] *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 *:data-[slot=select-value]:truncate [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="size-4.5 transition-[rotate] duration-300 group-data-[state=open]:rotate-180" />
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
            <DrawerHeader className="px-5 pt-5 pb-3">
              <DrawerTitle>{sheet.title ?? "Select"}</DrawerTitle>
              <DrawerDescription className="sr-only">Choose an option.</DrawerDescription>
            </DrawerHeader>
            <div
              role="listbox"
              aria-label={sheet.title}
              className="flex flex-col overflow-y-auto overscroll-contain px-5 pb-6"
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
          "bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 relative z-50 max-h-(--radix-select-content-available-height) min-w-32 origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto pointer-events-auto",
          position === "popper" &&
            "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
          className,
        )}
        position={position}
        // The list hands the focus back only once it has faded out. By then someone quick is in the next field.
        onCloseAutoFocus={(e) => {
          const now = document.activeElement;
          if (now && now !== document.body && !now.closest("[data-slot=select-content]")) e.preventDefault();
        }}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn(
            "p-0",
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
          "flex min-h-13.5 w-full cursor-pointer items-center gap-2.5 border-b border-border py-2 text-left text-[1.0625rem] font-semibold disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
          selected && "text-primary-emphasis",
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
        "relative flex w-full cursor-pointer items-center gap-2 py-2.5 pr-9 pl-3 font-medium outline-none select-none focus:bg-foreground focus:text-background data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className,
      )}
      {...props}
    >
      <span className="absolute right-2 flex size-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-4.5" />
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
