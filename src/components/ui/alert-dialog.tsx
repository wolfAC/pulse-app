'use client'

import * as React from 'react'
import { Slot } from 'radix-ui'
import {
  Activity,
  Award,
  CalendarDays,
  CreditCard,
  Dumbbell,
  GraduationCap,
  Landmark,
  LogOut,
  PiggyBank,
  Pill,
  Repeat,
  Target,
  Trash2,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { DialogTitle } from '@/components/ui/dialog'
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
  ResponsiveDialogHeader,
} from '@/components/ui/responsive-dialog'
import { cn } from '@/lib/utils'

/**
 * Confirmation dialogs (delete, sign out, clear data, ...).
 *
 * Same API as the Radix AlertDialog this replaces, so every confirmation in
 * the app keeps working, but they all render as the app's standard modal: a
 * centred dialog on desktop and a bottom sheet on phones, matching the other
 * sheets. Cancel and Action close the dialog.
 */

const AlertDialogContext = React.createContext<{ setOpen: (open: boolean) => void }>({
  setOpen: () => {},
})

function AlertDialog({
  open: openProp,
  onOpenChange,
  defaultOpen = false,
  children,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  defaultOpen?: boolean
  children?: React.ReactNode
}) {
  const [innerOpen, setInnerOpen] = React.useState(defaultOpen)
  const open = openProp ?? innerOpen
  const setOpen = React.useCallback(
    (next: boolean) => {
      if (openProp === undefined) setInnerOpen(next)
      onOpenChange?.(next)
    },
    [openProp, onOpenChange],
  )

  return (
    <AlertDialogContext.Provider value={{ setOpen }}>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        {children}
      </ResponsiveDialog>
    </AlertDialogContext.Provider>
  )
}

function AlertDialogTrigger({
  asChild,
  onClick,
  ...props
}: React.ComponentProps<'button'> & { asChild?: boolean }) {
  const { setOpen } = React.useContext(AlertDialogContext)
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      type={asChild ? undefined : 'button'}
      data-slot="alert-dialog-trigger"
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        onClick?.(e)
        if (!e.defaultPrevented) setOpen(true)
      }}
      {...props}
    />
  )
}

function AlertDialogContent({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof ResponsiveDialogContent>) {
  return (
    <ResponsiveDialogContent
      data-slot="alert-dialog-content"
      role="alertdialog"
      showCloseButton={false}
      className={className}
      // The dialog is portalled, but React events still bubble to the card it
      // was opened from: keep a click inside from opening that card.
      onClick={(e: React.MouseEvent<HTMLDivElement>) => {
        onClick?.(e)
        e.stopPropagation()
      }}
      {...props}
    />
  )
}

/** Plain text of a node, to read what a dialog title says. */
function textOf(node: React.ReactNode): string {
  return React.Children.toArray(node)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (React.isValidElement<{ children?: React.ReactNode }>(child)) return textOf(child.props.children)
      return ''
    })
    .join('')
}

// Which picture a deletion shows, from what the title says it deletes.
const DELETE_ICONS: [RegExp, LucideIcon][] = [
  [/savings/i, PiggyBank],
  [/goal/i, Target],
  [/event/i, CalendarDays],
  [/workout/i, Dumbbell],
  [/medicine/i, Pill],
  [/habit/i, Repeat],
  [/budget/i, Wallet],
  [/transaction/i, CreditCard],
  [/review/i, Award],
  [/loan|emi/i, Landmark],
  [/entry/i, Activity],
  [/item/i, GraduationCap],
  [/record/i, Users],
]

type Tone = 'danger' | 'warning'

const TONE_CLASSES: Record<Tone, { tile: string; image: string; warning: string }> = {
  danger: {
    tile: 'bg-destructive/12 text-destructive ring-destructive/6',
    image: 'ring-destructive/10',
    warning: 'text-destructive',
  },
  warning: {
    tile: 'bg-warning/15 text-warning ring-warning/8',
    image: 'ring-warning/10',
    warning: 'text-warning',
  },
}

/** The picture on a confirmation: an image of the thing, or an icon when there is none (or it fails to load). */
function DialogVisual({
  icon: Icon,
  image,
  tone,
}: {
  icon: LucideIcon
  image?: string
  tone: Tone
}) {
  const [failed, setFailed] = React.useState(false)
  if (image && !failed) {
    return (
      <img
        src={image}
        alt=""
        onError={() => setFailed(true)}
        className={cn('size-16 rounded-full object-cover ring-8', TONE_CLASSES[tone].image)}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-16 items-center justify-center rounded-full ring-8',
        TONE_CLASSES[tone].tile,
      )}
    >
      <Icon className="size-7" />
    </span>
  )
}

/**
 * Header of a confirmation. For a deletion (title starts with Delete, Remove
 * or Clear) or a sign out it lays out: title, a warning only, then a picture,
 * then below the picture what is happening. Anything else keeps the plain header.
 */
function AlertDialogHeader({
  className,
  children,
  icon,
  image,
  ...props
}: React.ComponentProps<'div'> & { icon?: LucideIcon; image?: string }) {
  const kids = React.Children.toArray(children)
  const title = kids.find((k) => React.isValidElement(k) && k.type === AlertDialogTitle)
  const description = kids.find((k) => React.isValidElement(k) && k.type === AlertDialogDescription)
  const titleText = React.isValidElement<{ children?: React.ReactNode }>(title)
    ? textOf(title.props.children).trim()
    : ''
  const isDeletion = /^(delete|remove|clear)\b/i.test(titleText)
  const isSignOut = /^sign\s?out\b/i.test(titleText)

  if (!isDeletion && !isSignOut) {
    return (
      <ResponsiveDialogHeader
        data-slot="alert-dialog-header"
        className={cn('border-b border-border pt-4 pb-4', className)}
        {...props}
      >
        {children}
      </ResponsiveDialogHeader>
    )
  }

  const tone: Tone = isDeletion ? 'danger' : 'warning'
  const warning = isDeletion
    ? "This action can't be undone."
    : 'Any unsaved changes will be lost.'
  const Icon =
    icon ??
    (isSignOut
      ? LogOut
      : (DELETE_ICONS.find(([pattern]) => pattern.test(titleText))?.[1] ?? Trash2))
  const rest = kids.filter((k) => k !== title && k !== description)

  return (
    <>
      <ResponsiveDialogHeader
        data-slot="alert-dialog-header"
        className={cn('items-center border-b border-border pt-4 pb-4 text-center!', className)}
        {...props}
      >
        {title}
        <p
          className={cn(
            'flex items-center justify-center gap-1.5 text-sm font-medium',
            TONE_CLASSES[tone].warning,
          )}
        >
          {warning}
        </p>
        {rest}
      </ResponsiveDialogHeader>
      <div
        data-slot="alert-dialog-body"
        className="flex flex-col items-center gap-6 px-4 pt-8 pb-8 text-center md:px-0 md:pt-8 md:pb-2"
      >
        <DialogVisual icon={Icon} image={image} tone={tone} />
        {description}
      </div>
    </>
  )
}

function AlertDialogFooter({
  className,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <ResponsiveDialogFooter
      data-slot="alert-dialog-footer"
      className={cn('flex-row gap-2', className)}
      {...props}
    />
  )
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogTitle>) {
  return (
    <DialogTitle
      data-slot="alert-dialog-title"
      className={cn('text-lg font-semibold', className)}
      {...props}
    />
  )
}

function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof ResponsiveDialogDescription>) {
  return (
    <ResponsiveDialogDescription
      data-slot="alert-dialog-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  )
}

function AlertDialogAction({
  className,
  onClick,
  ...props
}: React.ComponentProps<'button'>) {
  const { setOpen } = React.useContext(AlertDialogContext)
  return (
    <button
      type="button"
      className={cn(buttonVariants(), 'flex-1 md:flex-none', className)}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) setOpen(false)
      }}
      {...props}
    />
  )
}

function AlertDialogCancel({
  className,
  onClick,
  ...props
}: React.ComponentProps<'button'>) {
  const { setOpen } = React.useContext(AlertDialogContext)
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant: 'outline' }), 'flex-1 md:flex-none', className)}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) setOpen(false)
      }}
      {...props}
    />
  )
}

export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
}
