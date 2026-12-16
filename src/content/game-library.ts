import { privateGamesConfig } from "@/lib/private-config";
import { games } from "./games";

export const libraryGroups = ["favorites", "others"] as const;
export type LibraryGroup = (typeof libraryGroups)[number];
export type LibraryLayout = Record<LibraryGroup, number[]>;
export const defaultLibraryLayout: LibraryLayout =
  privateGamesConfig?.defaultLibraryLayout ?? {
    favorites: [],
    others: [],
  };

const displayedIds = new Set(
  libraryGroups.flatMap((group) => defaultLibraryLayout[group]),
);
export const gameCatalog = new Map(
  games
    .filter((game) => displayedIds.has(game.id))
    .map((game) => [game.id, game]),
);
export const libraryStorageKey = "kakaa:game-library-layout:v4";

function normalizeLayout(value: unknown): LibraryLayout {
  if (!value || typeof value !== "object") return defaultLibraryLayout;
  const result: LibraryLayout = { favorites: [], others: [] };
  const seen = new Set<number>();
  for (const group of libraryGroups) {
    const ids = (value as Partial<LibraryLayout>)[group];
    if (!Array.isArray(ids)) return defaultLibraryLayout;
    for (const id of ids) {
      if (gameCatalog.has(id) && !seen.has(id)) {
        seen.add(id);
        result[group].push(id);
      }
    }
  }
  for (const group of libraryGroups) {
    result[group].push(
      ...defaultLibraryLayout[group].filter((id) => !seen.has(id)),
    );
  }
  return result;
}

export function readLibraryLayout(): LibraryLayout {
  try {
    const stored = localStorage.getItem(libraryStorageKey);
    if (stored) return normalizeLayout(JSON.parse(stored));
  } catch {
    // Storage may be unavailable or contain invalid data.
  }
  return defaultLibraryLayout;
}
