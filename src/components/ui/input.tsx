import * as React from 'react'

import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-13.5 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium w-full min-w-0 border-0 bg-tint px-4 text-[1.0625rem] font-medium text-foreground shadow-[inset_0_-3px_0_transparent] outline-none transition-shadow placeholder:font-normal placeholder:text-muted-foreground focus-visible:shadow-[inset_0_-3px_0_var(--ring)] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:shadow-[inset_0_-3px_0_var(--over)]',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
