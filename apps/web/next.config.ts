import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@nuktaqr/db",
    "@nuktaqr/qr-engine",
    "@nuktaqr/solutions",
    "@nuktaqr/wallet",
    "@nuktaqr/ocr",
  ],
};

export default nextConfig;
