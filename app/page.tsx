import type { Metadata } from 'next'
import { db } from '@/lib/db'
import { buildSalonJsonLd, serializeJsonLd } from '@/lib/seo/json-ld'
import { siteOrigin } from '@/lib/seo/origin'
import { getSession } from '@/lib/auth/session'
import { getPublicTreatments, type PublicTreatment } from '@/lib/landing/catalog'
import { formatDuration, priceLabel } from '@/lib/landing/format'
import { hasPrice } from '@/lib/landing/consult'
import { WhatsAppFab } from '@/components/patient-portal/whatsapp-fab'
import { BookingPicker } from '@/components/landing/booking-picker'
import { LandingHeader, type LandingAccount } from '@/components/landing/landing-header'
import {
  AboutLu,
  HeroIntro,
  LandingFooter,
  LocationContact,
  TreatmentCatalog,
} from '@/components/landing/landing-sections'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

// Public landing: server-rendered, no auth gating. A valid session only changes
// the header link ("Mi cuenta" vs "Ingresar").
async function loadAccount(): Promise<LandingAccount> {
  try {
    const session = await getSession()
    if (!session) return null
    return { href: session.role === 'professional' ? '/dashboard' : '/patient' }
  } catch {
    return null
  }
}

async function loadTreatments(): Promise<PublicTreatment[]> {
  try {
    return await getPublicTreatments(db)
  } catch (error) {
    console.error('Landing: could not load treatments', error)
    return []
  }
}

export default async function LandingPage() {
  const [account, treatments] = await Promise.all([loadAccount(), loadTreatments()])

  const pickerTreatments = treatments.map((t) => ({
    id: t.id,
    name: t.name,
    summary: `${formatDuration(t.durationMinutes)} · ${priceLabel(t.priceCents)}`,
    needsPriceConsult: !hasPrice(t.priceCents),
  }))

  const jsonLd = buildSalonJsonLd({
    baseUrl: siteOrigin(),
    treatments: treatments.map((t) => ({ name: t.name, priceCents: t.priceCents })),
  })

  return (
    <>
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
    />
    <div className="min-h-screen bg-brand-warm-bg text-foreground motion-reduce:[&_*]:animate-none! motion-reduce:[&_*]:transition-none!">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-card focus:px-3.5 focus:py-2.5"
      >
        Saltar al contenido
      </a>
      <LandingHeader account={account} />
      <main id="main">
        <section aria-labelledby="hero-title" className="bg-brand-sage-light pb-14 pt-10 max-md:pb-10 max-md:pt-6">
          <div className="mx-auto grid max-w-[1200px] items-start gap-12 px-5 md:grid-cols-[0.85fr_1.15fr]">
            <HeroIntro />
            {/* Picker loads free slots from /api/public/slots */}
            <BookingPicker treatments={pickerTreatments} />
          </div>
        </section>
        <TreatmentCatalog treatments={treatments} />
        <AboutLu />
        <LocationContact />
      </main>
      <LandingFooter />
    </div>
    {/* Outside the reduced-motion scope: the FAB stays exactly as in source (S7) */}
    <WhatsAppFab />
    </>
  )
}
