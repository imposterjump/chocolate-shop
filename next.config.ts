import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Without this the finished package lacks sharp's own library and every photo upload fails.
  outputFileTracingIncludes: { '/*': ['node_modules/sharp/**/*', 'node_modules/@img/**/*'] },
  // Off on purpose: pages are built per request, because stock must be right and the security policy needs a fresh nonce.
  cacheComponents: false,
  partialPrefetching: false,
  poweredByHeader: false,
  images: { unoptimized: true }, // Our photos are ready-made. Otherwise /_next/image would draw new ones for anybody who asks
  logging: { serverFunctions: false }, // it would write the secrets of orders into the log of `npm run dev`
  devIndicators: false, // The badge lies on our phone menu. Errors still open their window
  experimental: { agentUpgrade: false },
  turbopack: { rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } } },
  // The six chocolates stand on the home page. /shop alone is only typed by hand
  redirects: async () => [{ source: '/:locale(en|ar)/shop', destination: '/:locale#all', permanent: false }],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'geolocation=(), camera=(), microphone=()' },
      ],
    },
  ],
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);
