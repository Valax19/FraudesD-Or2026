import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  outputFileTracingIncludes: {
    "/api/quiz/film": ["./private-quiz/*.mp3", "./private-quiz/*.flac", "./node_modules/flag-icons/flags/4x3/*.svg"],
    "/api/audio/*": ["./private-audio/*"],
  },
};

export default nextConfig;
