/** @type {import('next').NextConfig} */
const nextConfig = {
  // Cloudflare Pages uses the @cloudflare/next-on-pages adapter instead of `output: 'standalone'`
  outputFileTracingRoot: process.cwd(),
  // Serve images as static files (unoptimized) — _next/image optimization
  // endpoint is not supported on Cloudflare Workers via OpenNext.
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
