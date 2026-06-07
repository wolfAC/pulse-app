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

    // Clean ?open from URL immediately — prevents re-trigger on refresh
    const params = new URLSearchParams(searchParams.toString())
    params.delete('open')
    const cleanUrl = params.size > 0 ? `${pathname}?${params}` : pathname
    router.replace(cleanUrl, { scroll: false })

    // Push to intercepting route from within this layout — fires correctly
    const timer = setTimeout(() => {
      router.push(modalPath(openId))
    }, 50)

    return () => clearTimeout(timer)
  }, [searchParams, pathname, router, modalPath])
}
