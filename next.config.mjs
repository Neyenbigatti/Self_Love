/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only affects `next dev` (e.g. testing from a phone on the LAN): lets the dev
  // server's /_next/* resources and HMR be loaded from private 192.168.x.x hosts.
  // Has no effect on production builds.
  allowedDevOrigins: ['192.168.*.*'],
  images: {
    unoptimized: true,
  },
  // Private areas must never be indexed (client layouts cannot export metadata).
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
    return [
      { source: '/dashboard', headers: noindex },
      { source: '/dashboard/:path*', headers: noindex },
      { source: '/patient', headers: noindex },
      { source: '/patient/:path*', headers: noindex },
    ]
  },
  async redirects() {
    return [
      {
        source: '/dashboard/clinical-history',
        destination: '/dashboard/patients',
        permanent: true,
      },
    ]
  },
}

export default nextConfig
