'use client'

import { usePathname } from 'next/navigation'
// Next's bundled React exports ViewTransition; @types/react 18 does not know it.
// @ts-expect-error
import { ViewTransition } from 'react'

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // Only snapshot the outgoing route. The new page stays interactive as it fades in.
  return (
    <ViewTransition key={pathname} default="none" exit="auto">
      <main className="site-main">{children}</main>
    </ViewTransition>
  )
}
