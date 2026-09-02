import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "api.dicebear.com" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
    ],
  },
  compiler: {
    // Required for styled-components to render correctly during SSR
    styledComponents: true,
  },
};

export default nextConfig;
