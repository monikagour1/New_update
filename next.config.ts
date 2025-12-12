/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Turbopack configuration (Next.js 16+ uses Turbopack by default)
  turbopack: {},
  // External packages for server components (works with both webpack and turbopack)
  experimental: {
    serverComponentsExternalPackages: ['@langchain/core', '@langchain/google-genai', 'langchain'],
  },
};
module.exports = nextConfig;