import { privateSiteConfig } from "@/lib/private-config";

export type DemoChapter = {
  seconds: number;
  title: string;
  englishTitle: string;
};

export type DemoLogo = {
  src: string;
  width: number;
  height: number;
  pixelated?: boolean;
};

export type DemoVideo = {
  id: string;
  title: string;
  englishTitle: string;
  userId: number;
  vcode: string;
  poster?: string;
  logo: DemoLogo;
  chapters: DemoChapter[];
};

export const demoVideos: DemoVideo[] = privateSiteConfig?.demoVideos ?? [];
