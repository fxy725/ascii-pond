"use client";
import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCenter,
  type DragOverEvent,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { GameEntry } from "@/content/games";
import {
  defaultLibraryLayout,
  gameCatalog,
  libraryGroups,
  libraryStorageKey,
  readLibraryLayout,
  type LibraryLayout,
  type LibraryGroup,
} from "@/content/game-library";
import { gameCoverImage, gameLogoImage } from "@/lib/game-artwork";
import { privateGamesConfig } from "@/lib/private-config";

type PreviewMetadata = {
  screenshots: string[];
  developer: string;
  genres: string;
};
const metadata: Record<string, PreviewMetadata> =
  privateGamesConfig?.previews ?? {};
const extras: Record<number, PreviewMetadata> = Object.fromEntries(
  Object.entries(privateGamesConfig?.extras ?? {}).map(([key, value]) => [
    Number(key),
    value,
  ]),
);
type ActivePreview = {
  game: GameEntry;
  left: number;
  top: number;
  width: number;
  height: number;
};

function GamePreview({
  preview,
  chinese,
}: {
  preview: ActivePreview;
  chinese: boolean;
}) {
  const [frame, setFrame] = useState(0);
  const info = metadata[preview.game.id] || extras[preview.game.id];
  const shots = info?.screenshots.length
    ? info.screenshots
    : [preview.game.cover];
  useEffect(() => {
    setFrame(0);
    const timer = window.setInterval(
      () => setFrame((value) => (value + 1) % shots.length),
      2400,
    );
    return () => window.clearInterval(timer);
  }, [preview.game.id, shots.length]);
  return createPortal(
    <aside
      className="steam-game-preview"
      style={
        {
          left: preview.left,
          top: preview.top,
          width: preview.width,
          height: preview.height,
          "--game-art": `url("${preview.game.cover}")`,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <div className="steam-preview-backdrop" />
      <div className="steam-preview-heading">
        {chinese ? preview.game.title : preview.game.englishTitle}
      </div>
      <div className="steam-preview-slides">
        {shots.map((src, index) => (
          <Image
            key={src}
            src={src}
            alt=""
            fill
            sizes="280px"
            className={index === frame ? "is-active" : ""}
          />
        ))}
      </div>
      <div className="steam-preview-details">
        <p>
          {info?.genres ||
            (chinese ? preview.game.title : preview.game.englishTitle)}
        </p>
        {info?.developer && <p>{info.developer}</p>}
      </div>
    </aside>,
    document.body,
  );
}
function groupOf(layout: LibraryLayout, id: UniqueIdentifier) {
  if (id === "favorites" || id === "others") return id;
  return libraryGroups.find((group) => layout[group].includes(Number(id)));
}
function Artwork({
  game,
  chinese,
  onCoverLoad,
}: {
  game: GameEntry;
  chinese: boolean;
  onCoverLoad?: (src: string) => void;
}) {
  return (
    <div className="game-cover">
      <Image
        src={game.cover}
        alt={chinese ? game.title : game.englishTitle}
        {...gameCoverImage}
        draggable={false}
        onLoad={
          onCoverLoad &&
          ((event) => onCoverLoad(event.currentTarget.currentSrc))
        }
      />
      {game.logo && (
        <span className="game-cover-logo">
          <Image src={game.logo} alt="" {...gameLogoImage} draggable={false} />
        </span>
      )}
    </div>
  );
}
type CardProps = {
  game: GameEntry;
  chinese: boolean;
  enter: (event: PointerEvent<HTMLDivElement>, game: GameEntry) => void;
  leave: () => void;
};
function SortableGame({ game, chinese, enter, leave }: CardProps) {
  const card = useRef<HTMLDivElement>(null);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: game.id });
  return (
    <div
      ref={setNodeRef}
      data-game-id={game.id}
      className={`game-drag-item ${isDragging ? "game-dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-label={chinese ? game.title : game.englishTitle}
    >
      <div
        ref={card}
        className="game-card"
        onPointerEnter={(event) => enter(event, game)}
        onPointerLeave={leave}
      >
        <Artwork
          game={game}
          chinese={chinese}
          onCoverLoad={(src) =>
            card.current?.style.setProperty("--game-art", `url("${src}")`)
          }
        />
      </div>
    </div>
  );
}
function GameGroup({
  group,
  ids,
  chinese,
  enter,
  leave,
}: {
  group: LibraryGroup;
  ids: number[];
  chinese: boolean;
  enter: CardProps["enter"];
  leave: () => void;
}) {
  const { setNodeRef } = useDroppable({ id: group });
  return (
    <section
      ref={setNodeRef}
      className="games-tier"
      data-library-group={group}
      aria-labelledby={`group-${group}`}
    >
      <h3 id={`group-${group}`}>
        {group === "favorites"
          ? chinese
            ? "最爱"
            : "Favorites"
          : chinese
            ? "其他"
            : "Others"}
      </h3>
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={`games-grid ${!ids.length ? "games-drop-empty" : ""}`}>
          {ids.map((id) => (
            <SortableGame
              key={id}
              game={gameCatalog.get(id)!}
              chinese={chinese}
              enter={enter}
              leave={leave}
            />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}
export default function GameLibrary({ chinese }: { chinese: boolean }) {
  const [preview, setPreview] = useState<ActivePreview | null>(null);
  const [layout, setLayout] = useState<LibraryLayout>(defaultLibraryLayout);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const snapshot = useRef(layout);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 240, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  useEffect(() => {
    setLayout(readLibraryLayout());
  }, []);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function leave() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    setPreview(null);
  }
  useEffect(() => {
    window.addEventListener("scroll", leave, true);
    window.addEventListener("resize", leave);
    return () => {
      window.removeEventListener("scroll", leave, true);
      window.removeEventListener("resize", leave);
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    };
  }, []);
  function enter(event: PointerEvent<HTMLDivElement>, game: GameEntry) {
    leave();
    if (activeId !== null) return;
    if (
      event.pointerType !== "mouse" ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    )
      return;
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.round(rect.width * 1.43),
      gap = 14,
      height = rect.height;
    const left =
      rect.right + gap + width <= window.innerWidth - 12
        ? rect.right + gap
        : Math.max(12, rect.left - gap - width);
    const top = Math.max(
      12,
      Math.min(rect.top, window.innerHeight - height - 12),
    );
    hoverTimer.current = setTimeout(() => {
      hoverTimer.current = null;
      setPreview({ game, left, top, width, height });
    }, 600);
  }
  function transfer({ active, over }: DragOverEvent) {
    if (!over) return;
    setLayout((current) => {
      const from = groupOf(current, active.id),
        to = groupOf(current, over.id);
      if (!from || !to || from === to) return current;
      const destination = [...current[to]],
        index = destination.indexOf(Number(over.id));
      destination.splice(
        index < 0 ? destination.length : index,
        0,
        Number(active.id),
      );
      return {
        ...current,
        [from]: current[from].filter((id) => id !== Number(active.id)),
        [to]: destination,
      };
    });
  }
  function finish({ active, over }: DragEndEvent) {
    let next = over ? layout : snapshot.current;
    if (over) {
      const group = groupOf(layout, active.id);
      if (group && group === groupOf(layout, over.id)) {
        const from = layout[group].indexOf(Number(active.id)),
          to = layout[group].indexOf(Number(over.id));
        if (from >= 0 && to >= 0 && from !== to)
          next = { ...layout, [group]: arrayMove(layout[group], from, to) };
      }
    }
    setLayout(next);
    setActiveId(null);
    try {
      localStorage.setItem(libraryStorageKey, JSON.stringify(next));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }
  return (
    <div className={activeId !== null ? "games-sorting" : undefined}>
      <DndContext
        id="game-library-sorter"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => {
          leave();
          snapshot.current = layout;
          setActiveId(Number(active.id));
        }}
        onDragOver={transfer}
        onDragEnd={finish}
        onDragCancel={() => {
          setLayout(snapshot.current);
          setActiveId(null);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable: chinese
              ? "按空格拿起游戏，用方向键移动，空格放下，Escape取消。"
              : "Press Space to pick up, arrow keys to move, Space to drop, or Escape to cancel.",
          },
        }}
      >
        {libraryGroups.map((group) => (
          <GameGroup
            key={group}
            group={group}
            ids={layout[group]}
            chinese={chinese}
            enter={enter}
            leave={leave}
          />
        ))}
        <DragOverlay>
          {activeId !== null ? (
            <div className="game-card game-drag-overlay">
              <Artwork game={gameCatalog.get(activeId)!} chinese={chinese} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      {saveFailed && (
        <p className="games-save-warning" role="status">
          {chinese
            ? "当前浏览器无法保存排序，请保持页面打开。"
            : "Your browser could not save this order. Keep this page open."}
        </p>
      )}
      {preview && activeId === null && (
        <GamePreview
          key={preview.game.id}
          preview={preview}
          chinese={chinese}
        />
      )}
    </div>
  );
}
