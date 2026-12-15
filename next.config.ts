import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // Local / Cursor preview hosts only. Production (Vercel) uses the deployment host.
  allowedDevOrigins: ["localhost", "localhost:3000", "127.0.0.1", "127.0.0.1:3000"],
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "127.0.0.1:3000"],
    },
  },
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
