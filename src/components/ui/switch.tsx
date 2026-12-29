'use client'

import * as React from 'react'
import { Switch as SwitchPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-7.5 w-14 shrink-0 cursor-pointer items-center bg-border slant-both [--cut:0.5625rem] outline-none transition-colors duration-200 focus-visible:brightness-90 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block h-5.5 w-6.5 bg-muted-foreground slant-both [--cut:0.4375rem] transition-transform duration-300 ease-(--ease-snap) data-[state=checked]:translate-x-6.5 data-[state=checked]:bg-primary-foreground data-[state=unchecked]:translate-x-1"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
