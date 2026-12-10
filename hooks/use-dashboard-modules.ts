'use client'

import { useCallback, useEffect, useState } from 'react'

export const DASHBOARD_MODULE_IDS = [
  'stats',
  'upcoming',
  'pending',
  'weekly',
  'recent',
] as const

export type DashboardModuleId = (typeof DASHBOARD_MODULE_IDS)[number]

export const DASHBOARD_MODULES_STORAGE_KEY = 'selflove:dashboard-modules:v1'

/** Parse a stored JSON array of hidden ids; drops unknown/invalid entries and duplicates. */
export function parseHiddenModules(raw: string | null | undefined): DashboardModuleId[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return DASHBOARD_MODULE_IDS.filter((id) => parsed.includes(id))
  } catch {
    return []
  }
}

export function serializeHiddenModules(hidden: readonly DashboardModuleId[]): string {
  return JSON.stringify(DASHBOARD_MODULE_IDS.filter((id) => hidden.includes(id)))
}

export function toggleHiddenModule(
  hidden: readonly DashboardModuleId[],
  id: DashboardModuleId,
): DashboardModuleId[] {
  const next = hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id]
  return DASHBOARD_MODULE_IDS.filter((m) => next.includes(m))
}

function persist(hidden: readonly DashboardModuleId[]) {
  try {
    window.localStorage.setItem(
      DASHBOARD_MODULES_STORAGE_KEY,
      serializeHiddenModules(hidden),
    )
  } catch {
    // localStorage unavailable (private mode, quota, blocked): keep in-memory state only
  }
}

/**
 * Show/hide state for dashboard modules, persisted in localStorage.
 * Everything is visible on the server and first client render; the stored
 * choice is applied in an effect to avoid hydration mismatches.
 */
export function useDashboardModules() {
  const [hidden, setHidden] = useState<DashboardModuleId[]>([])

  useEffect(() => {
    try {
      setHidden(
        parseHiddenModules(window.localStorage.getItem(DASHBOARD_MODULES_STORAGE_KEY)),
      )
    } catch {
      // localStorage unavailable: stay with everything visible
    }
  }, [])

  const isVisible = useCallback(
    (id: DashboardModuleId) => !hidden.includes(id),
    [hidden],
  )

  const toggle = useCallback((id: DashboardModuleId) => {
    setHidden((prev) => {
      const next = toggleHiddenModule(prev, id)
      persist(next)
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setHidden([])
    persist([])
  }, [])

  return { hidden, isVisible, toggle, reset }
}
