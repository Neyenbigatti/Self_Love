"use client"

import Link from "next/link"
import { CalendarDays } from "lucide-react"
import type { BookingContext } from "@/lib/booking/context"

interface BookingContextBannerProps {
  context: BookingContext
}

// The landing booking picker has no section id; link to the landing root.
const PICKER_HREF = "/"

const linkClass =
  "shrink-0 rounded-sm text-xs font-medium text-primary underline underline-offset-2 outline-none cursor-pointer transition-colors hover:text-primary/70 hover:decoration-2 active:scale-[0.97] motion-reduce:transform-none motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

const hint = "Iniciá sesión o creá tu cuenta para confirmar el turno."

export function BookingContextBanner({ context }: BookingContextBannerProps) {
  const { summary } = context
  return (
    <section
      aria-label="Turno elegido"
      className="mb-5 min-w-0 rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-foreground [overflow-wrap:anywhere]"
    >
      {summary ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="min-w-0 font-semibold">{summary.name}</p>
            </div>
            <Link href={PICKER_HREF} aria-label="Cambiar horario" className={linkClass}>
              Cambiar
            </Link>
          </div>
          <p className="mt-0.5 pl-6 text-muted-foreground">{summary.slotLine}</p>
          <hr className="my-2.5 border-border" />
          <p className="text-xs text-muted-foreground">{hint}</p>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="min-w-0 text-xs text-muted-foreground">{hint}</p>
          <Link href={PICKER_HREF} aria-label="Elegir horario" className={linkClass}>
            Elegir horario
          </Link>
        </div>
      )}
    </section>
  )
}
