'use client'

import { Suspense, useEffect, useRef } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useRouter, useSearchParams } from 'next/navigation'
import { AuthCard, type VerificationNotice } from "@/components/auth/auth-card"
import { resolveRedirect } from '@/lib/auth/safe-redirect'
import { browserStorage, consumePendingRedirect } from '@/lib/booking/pending'

// Outcome flags set by the /api/auth/verify-email redirect
function useVerificationNotice(): VerificationNotice | undefined {
  const params = useSearchParams()
  const verified = params.get('verified')
  if (verified === '1' || verified === 'already') {
    return { type: 'success', alreadyVerified: verified === 'already' }
  }
  const reason = params.get('verify_error')
  if (reason) return { type: 'error', reason }
  return undefined
}

export default function AuthPage() {
  return (
    <Suspense fallback={null}>
      <AuthPageContent />
    </Suspense>
  )
}

function AuthPageContent() {
  const { user, isLoading, externalLoginCount } = useAuth()
  const router = useRouter()
  const params = useSearchParams()
  const verification = useVerificationNotice()

  // Redirect authenticated users to their portal, honoring a safe ?redirect=
  // (same-origin path allowed for the role) or a pending booking saved before
  // the register → verify email → login round-trip.
  // Only for visitors who arrive already logged in: a login done in this page
  // is routed by LoginForm itself (both consuming the pending entry would race).
  // A login detected from ANOTHER tab (externalLoginCount bump) also counts as
  // "arrived already logged in": this tab did not route it itself.
  const sawAnonymous = useRef(false)
  const handledExternal = useRef(externalLoginCount)
  useEffect(() => {
    if (!isLoading && !user) sawAnonymous.current = true
    if (externalLoginCount !== handledExternal.current) {
      handledExternal.current = externalLoginCount
      sawAnonymous.current = false
    }
    if (!isLoading && user && !sawAnonymous.current) {
      const explicit = params.get('redirect')
      const pending = consumePendingRedirect(browserStorage(), user.role, Date.now())
      router.replace(resolveRedirect(explicit ?? pending, user.role))
    }
  }, [user, isLoading, externalLoginCount, router, params])

  // Show loading while checking session (avoids flash)
  if (isLoading) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="animate-pulse text-muted-foreground text-sm">Cargando...</div>
      </main>
    )
  }

  // If user is loaded and is professional, will redirect via useEffect
  if (user) return null

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-6 lg:p-8">
      {/* Background Pattern */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-accent/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
      </div>

      {/* Content */}
      <div className="relative w-full">
        <AuthCard verification={verification} />
      </div>
    </main>
  )
}
