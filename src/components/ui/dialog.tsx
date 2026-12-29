'use client'

import * as React from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'

import { useExitCopy } from '@/hooks/use-exit-copy'
import { cn } from '@/lib/utils'
import { fitTitle } from '@/utils/fit-text'

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return <DialogPrimitive.Overlay data-slot="dialog-overlay" className={cn('plate-dim', className)} {...props} />
}

/** The two plates (plates.css). Use it through ResponsiveDialog, which brings their colours. */
function DialogContent({ className, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Content>) {
  const exitCopy = useExitCopy()
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content ref={exitCopy} data-slot="dialog-content" className={cn(className, 'plate-pop')} style={{ pointerEvents: 'auto' }} {...props}>
        {children}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="dialog-header" className={cn('flex flex-col gap-2 text-left', className)} {...props} />
}

function DialogFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="dialog-footer" className={cn('flex flex-col gap-1.5 px-5 pt-4.5 pb-5', className)} {...props} />
}

/** Its size follows the length of the text: two lines on the upper plate. */
function DialogTitle({ className, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  const text = React.Children.toArray(children).filter((c) => typeof c === 'string' || typeof c === 'number').join('')
  const size = text ? fitTitle(text, { max: 64, width: 335, lines: 2 }) : 46
  return (
    <DialogPrimitive.Title data-slot="dialog-title" className={className} style={{ '--fs': `min(${size / 16}rem, ${size / 3.9}vw)` } as React.CSSProperties} {...props}>
      {children}
    </DialogPrimitive.Title>
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-pretty', className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
