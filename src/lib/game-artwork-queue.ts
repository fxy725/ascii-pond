import { getImageProps } from "next/image";
import {
  gameCatalog,
  libraryGroups,
  readLibraryLayout,
} from "@/content/game-library";
import { gameCoverImage, gameLogoImage } from "./game-artwork";

export function getArtworkQueue() {
  const layout = readLibraryLayout();
  return libraryGroups.flatMap((group) =>
    layout[group].flatMap((id) => {
      const game = gameCatalog.get(id);
      if (!game) return [];
      const cover = getImageProps({
        ...gameCoverImage,
        src: game.cover,
        alt: "",
      }).props;
      if (!game.logo) return [cover];
      return [
        cover,
        getImageProps({ ...gameLogoImage, src: game.logo, alt: "" }).props,
      ];
    }),
  );
}
