import { privateSiteConfig } from "@/lib/private-config";

const custom = privateSiteConfig?.site;

export const site = {
  name: custom?.name ?? "KaKaa",
  url: custom?.url ?? "https://example.com",
  description: custom?.description ?? "expression of self",
  shareImage: custom?.shareImage ?? "/opengraph-image",
  githubUrl: custom?.githubUrl ?? "https://github.com/your-username",
} as const;
