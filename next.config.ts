import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    // The mobile folder is a standalone frontend repository inside a larger
    // local workspace; make its lockfile the authoritative build root.
    root: process.cwd(),
  },
};

export default nextConfig;
