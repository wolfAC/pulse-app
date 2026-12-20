import * as React from 'react'
import { Slot as SlotPrimitive } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90',
        secondary:
          'border-transparent bg-foreground/7 text-secondary-foreground [a&]:hover:bg-foreground/10',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground [a&]:hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
        outline:
          'border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
        // Status pills: tinted background, coloured text, optional leading icon.
        success: 'h-6.5 gap-1.5 border-transparent bg-success/12 px-2.5 font-semibold text-success',
        warning: 'h-6.5 gap-1.5 border-transparent bg-warning/13 px-2.5 font-semibold text-warning',
        danger: 'h-6.5 gap-1.5 border-transparent bg-destructive/10 px-2.5 font-semibold text-destructive',
        info: 'h-6.5 gap-1.5 border-transparent bg-info/10 px-2.5 font-semibold text-info',
        soft: 'h-6.5 gap-1.5 border-transparent bg-primary/10 px-2.5 font-semibold text-primary-emphasis',
        neutral: 'h-6.5 gap-1.5 border-transparent bg-foreground/6 px-2.5 font-semibold text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<'span'> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? SlotPrimitive.Slot : 'span'

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
