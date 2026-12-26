import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/lib/seo/origin'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard', '/patient', '/api', '/auth'],
    },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  }
}
