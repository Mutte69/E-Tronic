/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
  experimental: {
    serverActions: {
      // product photos are compressed in the browser first, but allow up
      // to 5 photos per save with room to spare
      bodySizeLimit: "25mb",
    },
  },
};

module.exports = nextConfig;
