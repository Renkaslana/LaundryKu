import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  redirects: async () => [
    { source: "/login", destination: "/masuk", permanent: false },
    { source: "/register", destination: "/daftar", permanent: false },
  ],
  // Upload gambar dibatasi 2 MB (§18); sisanya ruang untuk overhead multipart.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // Log dev bawaan mencetak argumen server action, termasuk password saat mendaftar.
  logging: { serverFunctions: false },
};

export default nextConfig;
