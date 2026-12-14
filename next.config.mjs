/** @type {import('next').NextConfig} */
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname
  : undefined;

const nextConfig = {
  // Proof-of-payment uploads (max 8 MB) go through a server action.
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
    // Share-image routes read fonts/placeholders, and the upload route the watermark logo, from disk at runtime.
    outputFileTracingIncludes: {
      "/**": ["./assets/fonts/**/*", "./assets/banner/**/*", "./public/placeholders/**/*"],
      "/api/admin/upload": ["./lib/watermark/**"],
    },
  },
  images: {
    // Product photos never change at the same address (a new upload gets a new name), so keep each resized copy
    // for 31 days instead of re-making it every hour (Supabase only says "1 hour"), and make fewer sizes.
    minimumCacheTTL: 2678400,
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
};

export default nextConfig;
