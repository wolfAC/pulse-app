'use client'

import * as React from 'react'
import { Slot } from 'radix-ui'
import { Check, Trash2 } from 'lucide-react'

import { buttonVariants, CUT_BUTTON, CutFace } from '@/components/ui/button'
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
 * Confirmations (delete, sign out, clear data, ...): the question on the upper plate, what happens on the lower one.
 * Same API as the Radix AlertDialog. Cancel and Action close it.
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
      <ResponsiveDialog open={open} onOpenChange={setOpen} ask>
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

function AlertDialogHeader(props: React.ComponentProps<typeof ResponsiveDialogHeader>) {
  return <ResponsiveDialogHeader data-slot="alert-dialog-header" {...props} />
}

function AlertDialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  // The action first, the way out below it, whatever order they are written in.
  return <ResponsiveDialogFooter data-slot="alert-dialog-footer" className={cn('flex-col-reverse', className)} {...props} />
}

function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogTitle>) {
  return (
    <DialogTitle
      className={className}
      {...props}
    />
  )
}

/** The header moves it to the lower plate, which it recognises by this very component. */
const AlertDialogDescription = ResponsiveDialogDescription

function AlertDialogAction({
  className,
  onClick,
  tone = 'default',
  icon,
  children,
  ...props
}: React.ComponentProps<'button'> & {
  /** `danger` for what cannot be undone. */
  tone?: 'default' | 'danger'
  /** In the second half of the button. */
  icon?: React.ReactNode
}) {
  const { setOpen } = React.useContext(AlertDialogContext)
  const danger = tone === 'danger'
  return (
    <button
      type="button"
      data-face="cut"
      className={cn(buttonVariants({ size: 'lg', variant: danger ? 'destructive' : 'default' }), CUT_BUTTON, 'w-full', className)}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) setOpen(false)
      }}
      {...props}
    >
      <CutFace icon={icon ?? (danger ? <Trash2 aria-hidden="true" /> : <Check aria-hidden="true" />)}>{children}</CutFace>
    </button>
  )
}

function AlertDialogCancel({ className, onClick, ...props }: React.ComponentProps<'button'>) {
  const { setOpen } = React.useContext(AlertDialogContext)
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant: 'ghost' }), 'w-full', className)}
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
