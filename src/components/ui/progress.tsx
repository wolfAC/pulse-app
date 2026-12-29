'use client'

import * as React from 'react'
import { Progress as ProgressPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

function Progress({
  className,
  value,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      className={cn('level w-full', className)}
      style={{ '--p': Math.min(1, Math.max(0, (value ?? 0) / 100)) } as React.CSSProperties}
      {...props}
    />
  )
}

export { Progress }
