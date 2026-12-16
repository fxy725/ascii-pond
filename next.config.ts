import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function loadPrivateJson(filename: string): string {
  if (process.env.PUBLIC_BUILD === "1") return "";
  const filePath = path.join(process.cwd(), ".local", filename);
  if (!fs.existsSync(filePath)) return "";
  return fs.readFileSync(filePath, "utf8");
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  images: { qualities: [75, 90] },
  experimental: { cpus: 1 },
  env: {
    NEXT_PUBLIC_SITE_CONFIG: loadPrivateJson("site-config.json"),
    NEXT_PUBLIC_GAMES_CONFIG: loadPrivateJson("games-data.json"),
  },
  async redirects() {
    return [
      { source: "/blog", destination: "/about", permanent: true },
      { source: "/gallery", destination: "/demo", permanent: true },
      {
        source: "/opengraph-image.png",
        destination: "/opengraph-image",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
