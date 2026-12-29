'use client'

import { Check, TriangleAlert } from 'lucide-react'

import { useToast } from '@/hooks/use-toast'
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from '@/components/ui/toast'

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props}>
            <div className="flex min-w-0 flex-1 items-center gap-3 slant bg-(--toast) py-3 pr-9 pl-4 text-(--toast-ink)">
              {props.variant === 'destructive' ? <TriangleAlert aria-hidden="true" className="size-5.5 shrink-0" /> : <Check aria-hidden="true" className="size-5.5 shrink-0" />}
              <div className="grid min-w-0 flex-1 gap-0.5 wrap-break-word">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && (
                  <ToastDescription>{description}</ToastDescription>
                )}
              </div>
              {action}
            </div>
            <ToastClose />
          </Toast>
        )
      })}
      <ToastViewport />
    </ToastProvider>
  )
}
