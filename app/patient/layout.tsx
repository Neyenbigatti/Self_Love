'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/lib/auth-context'
import { useRouter } from 'next/navigation'
import { getProtectedRedirect } from '@/lib/auth/protected-redirect'
import { PatientSidebar } from '@/components/patient-portal/patient-sidebar'
import { PatientTopbar } from '@/components/patient-portal/patient-topbar'
import { WhatsAppFab } from '@/components/patient-portal/whatsapp-fab'

export default function PatientLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, isLoading, isLoggingOut } = useAuth()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Redirect non-patient users away
  useEffect(() => {
    const target = getProtectedRedirect({
      isLoading,
      isLoggingOut,
      userRole: user?.role ?? null,
      requiredRole: 'patient',
    })
    if (target) router.replace(target)
  }, [user, isLoading, isLoggingOut, router])

  if (isLoading || !user || user.role !== 'patient') {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="animate-pulse text-sm text-muted-foreground">Cargando...</div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-brand-warm-bg">
      <PatientSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <PatientTopbar
          onMenuToggle={() => setSidebarOpen((prev) => !prev)}
          isMenuOpen={sidebarOpen}
        />
        <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 sm:pb-6">{children}</main>
        <WhatsAppFab />
      </div>
    </div>
  )
}
