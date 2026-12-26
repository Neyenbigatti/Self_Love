import { CLINIC_WHATSAPP_NUMBER } from '@/lib/payment/config';
import { SITE_DESCRIPTION, SITE_LOGO_PATH, SITE_NAME } from './site';

export interface SeoTreatment {
  name: string;
  /** cents; null/0 means "consultar" and the price is omitted */
  priceCents: number | null;
}

export interface SalonJsonLdInput {
  /** Public origin, e.g. https://cosmetologialu.com.ar */
  baseUrl: string;
  treatments: SeoTreatment[];
}

function priceString(cents: number): string {
  const value = cents / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** schema.org BeautySalon for the public landing. Pure: no I/O. */
export function buildSalonJsonLd({ baseUrl, treatments }: SalonJsonLdInput): Record<string, unknown> {
  const origin = baseUrl.replace(/\/+$/, '');
  const logo = `${origin}${SITE_LOGO_PATH}`;
  const offers = treatments.map((t) => ({
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name: t.name },
    ...(t.priceCents && t.priceCents > 0
      ? { price: priceString(t.priceCents), priceCurrency: 'ARS' }
      : {}),
  }));
  return {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: origin,
    logo,
    image: logo,
    telephone: `+${CLINIC_WHATSAPP_NUMBER}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Calle 50 entre 128 y 129 N° 1374',
      addressLocality: 'Colón',
      addressRegion: 'Provincia de Buenos Aires',
      addressCountry: 'AR',
    },
    ...(offers.length > 0
      ? { hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Tratamientos', itemListElement: offers } }
      : {}),
  };
}

/** JSON for an inline <script type="application/ld+json">; `<` escaped against script injection. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
