import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIREBASE_AUTH_HOST = `${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'nepastra-d76ec'}.firebaseapp.com`;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Self-contained server in .next/standalone, used by the Dockerfile.
  output: 'standalone',
  // Trace files from this folder only, even if a lockfile exists higher up.
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  experimental: {
    // CSS goes into the HTML instead of separate render-blocking files: faster first paint on phones.
    inlineCss: true,
  },
  async rewrites() {
    return [
      // Firebase's sign-in handler, served from this domain. Lets the Google sign-in screen name
      // cv.nepastra.com instead of nepastra-d76ec.firebaseapp.com, and keeps redirect sign-in
      // working in browsers that block third-party storage. Used only when the auth domain is set to
      // this site (see src/lib/firebase.ts); harmless otherwise.
      { source: '/__/auth/:path*', destination: `https://${FIREBASE_AUTH_HOST}/__/auth/:path*` },
      { source: '/__/firebase/:path*', destination: `https://${FIREBASE_AUTH_HOST}/__/firebase/:path*` },
    ];
  },
  async redirects() {
    return [
      // Old links to the builder's former home.
      { source: '/app', destination: '/builder', permanent: true },
      { source: '/editor', destination: '/builder', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // SAMEORIGIN, not DENY: Firebase Auth frames its own handler from this origin.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
      {
        // Self-hosted fonts never change name; let browsers and Cloudflare keep them.
        source: '/fonts/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
