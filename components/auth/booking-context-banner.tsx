"use client"

import type { BookingContext } from "@/lib/booking/context"

interface BookingContextBannerProps {
  context: BookingContext
  mode: "login" | "register"
  onSwitchToLogin: () => void
  onSwitchToRegister: () => void
}

const linkClass =
  "font-semibold underline underline-offset-2 hover:text-primary rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

export function BookingContextBanner({ context, mode, onSwitchToLogin, onSwitchToRegister }: BookingContextBannerProps) {
  return (
    <section
      aria-labelledby="booking-context-title"
      className="mb-5 min-w-0 rounded-lg border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-foreground [overflow-wrap:anywhere]"
    >
      <h2 id="booking-context-title" className="font-semibold">
        Tu horario elegido
      </h2>
      {context.turnoLine && <p className="mt-1 font-medium">{context.turnoLine}</p>}
      <p className="mt-1">
        {mode === "login" ? (
          "¿Ya tenés cuenta? Iniciá sesión para confirmarlo."
        ) : (
          <>
            ¿Ya tenés cuenta?{" "}
            <button type="button" onClick={onSwitchToLogin} className={linkClass}>
              Iniciá sesión
            </button>{" "}
            para confirmarlo.
          </>
        )}
      </p>
      <p className="mt-1">
        {mode === "register" ? (
          "¿Es tu primera vez? Creá tu cuenta: tu horario queda guardado."
        ) : (
          <>
            ¿Es tu primera vez?{" "}
            <button type="button" onClick={onSwitchToRegister} className={linkClass}>
              Creá tu cuenta
            </button>
            : tu horario queda guardado.
          </>
        )}
      </p>
    </section>
  )
}
