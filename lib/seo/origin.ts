import { env } from '@/lib/env';

/** Public origin without trailing slash (from APP_URL). */
export function siteOrigin(appUrl: string = env.APP_URL): string {
  return appUrl.replace(/\/+$/, '');
}
