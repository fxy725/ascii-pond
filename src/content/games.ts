import { privateGamesConfig } from "@/lib/private-config";

export type GameTier = "masterpiece" | "great" | "average";

export interface GameEntry {
  id: number;
  title: string;
  englishTitle: string;
  tier: GameTier;
  cover: string;
  logo?: string;
  shape: "portrait" | "landscape";
  kind: "game" | "tool";
}

export const games: GameEntry[] = privateGamesConfig?.games ?? [];
