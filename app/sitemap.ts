import type { MetadataRoute } from 'next'
import { siteOrigin } from '@/lib/seo/origin'

// Only public pages. /login and private areas are intentionally excluded.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteOrigin(), changeFrequency: 'weekly', priority: 1 }]
}
