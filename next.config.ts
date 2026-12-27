import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents en partialPrefetching staan uit: nog niet volledig ondersteund op Cloudflare (OpenNext).
  // Afbeeldingen niet laten omrekenen door de server (op Cloudflare kost dat mogelijk geld).
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // De service worker nooit bewaren, zodat updates direct doorkomen.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;

// initOpenNextCloudflareForDev() staat bewust uit: we gebruiken geen Cloudflare-bindings,
// en Windows blokkeert het testprogramma (workerd) dat het start ("spawn UNKNOWN").
