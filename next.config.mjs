/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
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
