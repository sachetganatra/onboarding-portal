import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // The app is opened through Cursor's preview host, which is not the same
  // host Next sees on the forwarded request. Without this, sign-in and every
  // other admin form fail with "Invalid Server Actions request."
  allowedDevOrigins: [
    "localhost",
    "localhost:3000",
    "127.0.0.1",
    "127.0.0.1:3000",
    "**.agent.cvm.dev",
    "**.cursorvm.com",
    "**.trycloudflare.com",
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "localhost:3000",
        "127.0.0.1:3000",
        "**.agent.cvm.dev",
        "**.cursorvm.com",
        "**.trycloudflare.com",
      ],
    },
  },
  serverExternalPackages: ["@prisma/client", "prisma"],
};

export default nextConfig;
