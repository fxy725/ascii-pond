import type { DemoVideo } from "@/content/demo";
import type { AboutContact } from "@/content/about";
import type { GameEntry } from "@/content/games";

export type PrivateHomeLocale = {
  greeting: string;
  schoolPrefix: string;
  schoolName: string;
  schoolUrl?: string;
  schoolSuffix: string;
  bioLine: string;
};

export type PrivateProjectCover = {
  id: string;
  tint: string;
  image: string;
  href?: string;
  zhTitle: string;
  enTitle: string;
};

export type PrivateRegistration = {
  icp?: string;
  icpUrl?: string;
  police?: string;
  policeUrl?: string;
  policeIcon?: string;
};

export type PrivateSiteConfig = {
  site?: {
    name?: string;
    url?: string;
    description?: string;
    shareImage?: string;
    githubUrl?: string;
  };
  icons?: {
    favicon?: string;
    icon32?: string;
    apple?: string;
  };
  home?: {
    zh?: PrivateHomeLocale;
    en?: PrivateHomeLocale;
  };
  about?: {
    bio?: {
      zh?: {
        bioFirst?: string;
        bioSecond?: string;
        bioContactNote?: string;
      };
      en?: {
        bioFirst?: string;
        bioSecond?: string;
        bioContactNote?: string;
      };
    };
    contacts?: AboutContact[];
    nailong?: {
      dark: string;
      light: string;
    } | null;
    projectCovers?: PrivateProjectCover[];
  };
  demoVideos?: DemoVideo[];
  registration?: PrivateRegistration | null;
};

export type PrivateGamePreview = {
  screenshots: string[];
  developer: string;
  genres: string;
};

export type PrivateGamesConfig = {
  games?: GameEntry[];
  defaultLibraryLayout?: {
    favorites: number[];
    others: number[];
  };
  previews?: Record<string, PrivateGamePreview>;
  extras?: Record<string, PrivateGamePreview>;
};

function parseJsonEnv<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const privateSiteConfig = parseJsonEnv<PrivateSiteConfig>(
  process.env.NEXT_PUBLIC_SITE_CONFIG,
);

export const privateGamesConfig = parseJsonEnv<PrivateGamesConfig>(
  process.env.NEXT_PUBLIC_GAMES_CONFIG,
);
