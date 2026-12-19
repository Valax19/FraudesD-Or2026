import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  outputFileTracingIncludes: {
    "/api/audio/*": ["./private-audio/*"],
  },
};

export default nextConfig;
