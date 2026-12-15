import path from "node:path";
import type { NextConfig } from "next";

// On GitHub Pages the site lives at /<repo-name>; the workflow passes PAGES_BASE_PATH.
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  turbopack: { root: path.join(__dirname, "..") },
};

export default nextConfig;
