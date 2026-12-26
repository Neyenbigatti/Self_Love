/* eslint-disable @typescript-eslint/no-explicit-any -- loose access to JSON-LD output in assertions */
/**
 * SEO tests. Run with: npx tsx lib/seo/seo.test.ts
 */
import { assert, finish } from '@/lib/security/test-setup';

process.env.APP_URL = 'https://cosmetologialu.com.ar';

async function main() {
  const { buildSalonJsonLd, serializeJsonLd } = await import('./json-ld');
  const robots = (await import('@/app/robots')).default;
  const sitemap = (await import('@/app/sitemap')).default;

  // ── JSON-LD ──
  const ld = buildSalonJsonLd({
    baseUrl: 'https://cosmetologialu.com.ar',
    treatments: [
      { name: 'Limpieza facial', priceCents: 2800000 },
      { name: 'Consulta </script><b>', priceCents: null },
      { name: 'Gratis', priceCents: 0 },
    ],
  }) as Record<string, any>;
  assert(ld['@context'] === 'https://schema.org' && ld['@type'] === 'BeautySalon', 'context/type');
  assert(ld.name === 'Cosmetología Lu', 'name');
  assert(ld.url === 'https://cosmetologialu.com.ar', 'url');
  assert(ld.logo === 'https://cosmetologialu.com.ar/brand/logo-mark.png', 'logo');
  assert(ld.image === 'https://cosmetologialu.com.ar/brand/logo-mark.png', 'image');
  assert(ld.telephone === '+5492473560625', 'telephone');
  assert(JSON.stringify(ld.address) === JSON.stringify({
    '@type': 'PostalAddress',
    streetAddress: 'Calle 50 entre 128 y 129 N° 1374',
    addressLocality: 'Colón',
    addressRegion: 'Provincia de Buenos Aires',
    addressCountry: 'AR',
  }), 'address exact');
  const offers = ld.hasOfferCatalog.itemListElement;
  assert(ld.hasOfferCatalog['@type'] === 'OfferCatalog' && offers.length === 3, 'catalog has 3 offers');
  assert(
    JSON.stringify(offers[0]) === JSON.stringify({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: 'Limpieza facial' },
      price: '28000',
      priceCurrency: 'ARS',
    }),
    `offer with price: ${JSON.stringify(offers[0])}`,
  );
  assert(JSON.stringify(offers[1]).includes('"price"') === false, 'price omitted when null');
  assert(JSON.stringify(offers[2]).includes('priceCurrency') === false, 'price omitted when 0');
  const empty = buildSalonJsonLd({ baseUrl: 'https://x.test', treatments: [] }) as Record<string, any>;
  assert(empty.hasOfferCatalog === undefined, 'no catalog when no treatments');

  const s = serializeJsonLd(ld);
  assert(!s.includes('<'), 'no raw < in serialized output: ' + s.slice(s.indexOf('<') - 20, s.indexOf('<') + 20));
  assert(s.includes('\\u003c/script>'), 'angle bracket escaped as unicode escape');
  assert(JSON.parse(s).hasOfferCatalog.itemListElement[1].itemOffered.name === 'Consulta </script><b>', 'round-trips');

  // ── robots ──
  const r = robots() as any;
  assert(JSON.stringify(r.rules) === JSON.stringify({
    userAgent: '*',
    allow: '/',
    disallow: ['/dashboard', '/patient', '/api', '/auth'],
  }), `robots rules: ${JSON.stringify(r.rules)}`);
  assert(r.sitemap === 'https://cosmetologialu.com.ar/sitemap.xml', `robots sitemap: ${r.sitemap}`);

  // ── sitemap ──
  const sm = sitemap();
  assert(sm.length === 1 && sm[0].url === 'https://cosmetologialu.com.ar', `sitemap urls: ${JSON.stringify(sm)}`);
  assert(!sm.some((e) => e.url.includes('/login')), 'login not in sitemap');

  finish();
}
main().catch((e) => { console.error(e); process.exit(1); });
