import type { Metadata } from "next";
import Navigation from "@/components/Navigation";
import AnalyticsTracker from "@/components/AnalyticsTracker";
import GameArtworkPrefetch from "@/components/GameArtworkPrefetch";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { site } from "@/content/site";
import { privateSiteConfig } from "@/lib/private-config";
import "./reference.css";
import "./site.css";

const customIcons = privateSiteConfig?.icons;
const siteIcons: Metadata["icons"] = customIcons
  ? {
      icon: [
        ...(customIcons.favicon
          ? [{ url: customIcons.favicon, sizes: "any" }]
          : []),
        ...(customIcons.icon32
          ? [{ url: customIcons.icon32, type: "image/png", sizes: "32x32" }]
          : []),
      ],
      ...(customIcons.apple
        ? {
            apple: {
              url: customIcons.apple,
              sizes: "180x180",
              type: "image/png",
            },
          }
        : {}),
    }
  : {
      icon: [{ url: "/favicon.ico", sizes: "any" }],
    };

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || site.url),
  title: { default: site.name, template: "%s" },
  description: site.description,
  openGraph: {
    title: site.name,
    siteName: site.name,
    description: site.description,
    images: [
      {
        url: site.shareImage,
        width: 1200,
        height: 630,
        alt: site.name,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: site.description,
    images: [site.shareImage],
  },
  icons: siteIcons,
};

const themeScript = `try{var t=localStorage.getItem('theme')||'dark';t=t==='light'?'light':'dark';document.documentElement.classList.add(t);document.documentElement.style.colorScheme=t}catch(e){document.documentElement.classList.add('dark')}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          as="font"
          href="/media/07c7676b89ed2778-s.p.45535valc9rzk.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          href="/media/c372dc0e3983fd83-s.p.171go9sv162eg.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          href="/media/geist_mono_latin_400_normal-s.p.0cd_-v3p9jh1i.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          href="/media/geist_sans_latin_400_normal-s.p.1j8vswvs1z8b9.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          href="/media/geist_sans_latin_500_normal-s.p.11s1i6_3ddqwk.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body
        data-application="kakaa"
        className="ec5Qua_variable _6PvPua_variable _6A8B0a_variable VgmiAG_variable scroll-smooth overflow-x-clip bg-background text-foreground"
      >
        <ThemeProvider>
          <LanguageProvider>
            <Navigation />
            {children}
            <AnalyticsTracker />
            <GameArtworkPrefetch />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
