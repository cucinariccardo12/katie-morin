import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A fully static site: `next build` writes the whole site to `out/`.
  output: "export",
  images: { unoptimized: true },
  transpilePackages: ["three"],
};

export default nextConfig;
