import Link from 'next/link'
import type { PublicTreatment } from '@/lib/landing/catalog'
import { formatDuration, formatPriceArs } from '@/lib/landing/format'
import { hasPrice } from '@/lib/landing/consult'
import { ConsultPriceLink } from './consult-price-link'
import { BrandMark } from './landing-header'
import { ADDRESS, BOOK_LOGIN_HREF, BRAND_NAME, WHATSAPP_DISPLAY } from './constants'

const eyebrow = 'text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground'
const wrap = 'mx-auto max-w-[1200px] px-5'

export function HeroIntro() {
  return (
    <div>
      <p className={eyebrow}>Cosmetología en Colón</p>
      <h1 id="hero-title" className="mb-4 mt-2 font-serif text-[clamp(2rem,4.6vw,3.2rem)] font-bold leading-[1.1]">
        Elegí tu horario y reservá en un minuto.
      </h1>
      <p className="max-w-[30em] text-lg text-foreground/85">
        Soy Lu. Atiendo con turno, en un consultorio tranquilo. Reservás online y te
        registrás recién al confirmar.
      </p>
      <ul className="mt-6 grid gap-2">
        {['Precios a la vista', 'Registrarte recién al confirmar', 'Calle 50 entre 128 y 129 N° 1374'].map(
          (f) => (
            <li key={f} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-brand-sage-btn">
                ✓
              </span>
              {f}
            </li>
          ),
        )}
      </ul>
    </div>
  )
}

export function TreatmentCatalog({ treatments }: { treatments: PublicTreatment[] }) {
  return (
    <section id="catalogo" aria-labelledby="catalogo-title" className="scroll-mt-4 py-16">
      <div className={wrap}>
        <p className={eyebrow}>Catálogo</p>
        <h2 id="catalogo-title" className="mb-7 mt-2 font-serif text-[clamp(1.7rem,3vw,2.3rem)] font-bold">
          Tratamientos y precios
        </h2>
        {treatments.length === 0 ? (
          <p className="text-muted-foreground">
            Estamos actualizando el catálogo. Escribinos por WhatsApp para consultar.
          </p>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
            {treatments.map((t) => (
              <li
                key={t.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-brand-warm-border bg-card p-5"
              >
                <div>
                  <h3 className="mb-1.5 font-serif text-lg font-bold">{t.name}</h3>
                  {t.description && (
                    <p className="text-[0.95rem] text-muted-foreground">{t.description}</p>
                  )}
                </div>
                <div className="flex items-baseline justify-between border-t border-dashed border-brand-warm-border pt-3">
                  <span className="text-muted-foreground">{formatDuration(t.durationMinutes)}</span>
                  {hasPrice(t.priceCents) ? (
                    <b className="text-lg tabular-nums">{formatPriceArs(t.priceCents)}</b>
                  ) : (
                    <ConsultPriceLink treatmentName={t.name} className="min-h-0" />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

export function AboutLu() {
  return (
    <section id="sobre-mi" aria-labelledby="sobre-title" className="bg-brand-rose-light py-14">
      <div className={`${wrap} grid items-center gap-8 md:grid-cols-[auto_1fr]`}>
        <svg
          viewBox="0 0 200 240"
          aria-hidden="true"
          focusable="false"
          className="w-[72px] md:w-[110px]"
        >
          <path d="M100 235V120" stroke="#4A7A5C" strokeWidth="5" strokeLinecap="round" />
          <path
            d="M100 215c-25-6-45 6-62 22M100 190c22-12 42-8 56 6"
            stroke="#8DAD99"
            strokeWidth="5"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M45 30c-15 55 5 100 55 118 50-18 70-63 55-118-15 35-33 46-55 46S60 65 45 30z"
            fill="#fff"
            stroke="#D48787"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <ellipse cx="100" cy="95" rx="9" ry="30" fill="#D4B888" />
        </svg>
        <div>
          <p className={eyebrow}>Sobre mí</p>
          <h2 id="sobre-title" className="mb-2 mt-2 font-serif text-3xl font-bold">
            Primero escucho, después trabajo
          </h2>
          <p className="mb-2 max-w-[44em]">
            Soy cosmetóloga y atiendo en Colón. Miro tu piel, te explico qué conviene y qué no,
            y armamos juntas un plan realista.
          </p>
          <p className="max-w-[44em]">
            Si dudás qué elegir, empezá por una limpieza facial profunda o escribime.
          </p>
        </div>
      </div>
    </section>
  )
}

export function LocationContact() {
  return (
    <section id="contacto" aria-labelledby="contacto-title" className="py-16">
      <div className={`${wrap} grid items-center gap-10 md:grid-cols-2`}>
        <div>
          <p className={eyebrow}>Dónde estoy</p>
          <h2 id="contacto-title" className="my-2 font-serif text-3xl font-bold">
            Colón, Buenos Aires
          </h2>
          <address className="mb-4 not-italic">{ADDRESS}</address>
          <p>WhatsApp: {WHATSAPP_DISPLAY}</p>
        </div>
        <svg
          viewBox="0 0 480 320"
          role="img"
          aria-label="Mapa ilustrativo: la dirección está en Calle 50 entre 128 y 129"
          className="block h-auto w-full rounded-xl"
        >
          <rect width="480" height="320" fill="#E0EDE4" />
          <g fill="#FAFAF9">
            <rect x="0" y="136" width="480" height="48" />
            <rect x="120" y="0" width="40" height="320" />
            <rect x="320" y="0" width="40" height="320" />
            <rect x="0" y="40" width="480" height="18" opacity=".7" />
            <rect x="0" y="262" width="480" height="18" opacity=".7" />
          </g>
          <g fill="#B5CBBB" opacity=".6">
            <rect x="190" y="70" width="100" height="50" rx="4" />
            <rect x="190" y="200" width="100" height="50" rx="4" />
            <rect x="20" y="70" width="80" height="50" rx="4" />
            <rect x="380" y="200" width="80" height="50" rx="4" />
          </g>
          <g fontFamily="system-ui,sans-serif" fontSize="13" fill="#4a4a4a">
            <text x="20" y="165">Calle 50</text>
            <text x="109" y="300" transform="rotate(-90 140 300)">Calle 128</text>
            <text x="340" y="300" transform="rotate(-90 340 300)">Calle 129</text>
          </g>
          <path
            d="M240 168c-14-16-22-26-22-38a22 22 0 0144 0c0 12-8 22-22 38z"
            fill="#4A7A5C"
            stroke="#fff"
            strokeWidth="3"
          />
          <circle cx="240" cy="130" r="8" fill="#fff" />
          <text x="240" y="204" textAnchor="middle" fontFamily="system-ui,sans-serif" fontSize="14" fontWeight="700" fill="#1e1e1e">
            N° 1374
          </text>
          <text x="466" y="312" textAnchor="end" fontFamily="system-ui,sans-serif" fontSize="10" fill="#4a4a4a">
            Mapa ilustrativo
          </text>
        </svg>
      </div>
    </section>
  )
}

export function LandingFooter() {
  const link =
    'cursor-pointer rounded-sm underline underline-offset-4 outline-none transition-colors duration-150 hover:text-accent hover:decoration-2 motion-reduce:transition-none focus-visible:ring-[3px] focus-visible:ring-ring'
  return (
    <footer className="bg-foreground pb-24 pt-10 text-background">
      <div className={`${wrap} grid gap-3`}>
        <BrandMark className="text-background" />
        <p>{ADDRESS}</p>
        <p>
          WhatsApp: {WHATSAPP_DISPLAY} ·{' '}
          <Link href="/login" className={link}>
            Ya soy paciente / Ingresar
          </Link>
        </p>
        <p>
          <Link href={BOOK_LOGIN_HREF} className={link}>
            Reservar un turno
          </Link>
        </p>
        <p className="text-sm text-background/75">
          © {new Date().getFullYear()} {BRAND_NAME}. Los precios y horarios pueden cambiar; se
          confirman al reservar.
        </p>
      </div>
    </footer>
  )
}
