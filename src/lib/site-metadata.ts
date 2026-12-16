import type { Metadata } from "next";
import { site } from "@/content/site";

export function pageMetadata(title: string, path: string): Metadata {
  const pageTitle = title === site.name ? title : `${title} | ${site.name}`;
  return {
    title: pageTitle,
    description: site.description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.name,
      title: pageTitle,
      description: site.description,
      url: path,
      images: [
        { url: site.shareImage, width: 1200, height: 630, alt: site.name },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: site.description,
      images: [site.shareImage],
    },
  };
}
