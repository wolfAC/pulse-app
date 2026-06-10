'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'

export function useOpenFromSearch(modalPath: (id: string) => string) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  useEffect(() => {
    const openId = searchParams.get('open')
    if (!openId) return

    // Push to intercepting route from within this layout — fires correctly
    // Use replace instead of push to avoid the "back-button loop" where
    // navigating back from the modal returns to the ?open=id URL,
    // which would immediately re-open the modal.
    const timer = setTimeout(() => {
      router.replace(modalPath(openId))
    }, 50)

    return () => clearTimeout(timer)
  }, [searchParams, router, modalPath])
}
