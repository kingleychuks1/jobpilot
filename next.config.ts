import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@libsql/client", "mammoth"],
  experimental: {
    serverActions: {
      // CV uploads are up to 5 MB, plus room for multipart overhead.
      bodySizeLimit: "6mb",
    },
  },
};

export default nextConfig;
