import * as React from 'react'
import { Slot as SlotPrimitive } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 pr-3.5 pl-2.5 py-1 text-sm font-semibold whitespace-nowrap slant [--cut:0.5625rem] [&>svg]:pointer-events-none [&>svg]:size-3.5',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground',
        secondary:
          'bg-tint text-foreground',
        destructive:
          'bg-[#c2410c] text-white',
        outline:
          'bg-tint text-foreground',
        // Status pills: tinted background, coloured text, optional leading icon.
        success: 'bg-tint text-success',
        warning: 'bg-tint text-warning',
        danger: 'bg-tint text-destructive',
        info: 'bg-tint text-info',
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
