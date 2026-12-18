import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { privateSiteConfig } from "@/lib/private-config";

type ProjectCardItem = {
  id: string;
  tint: string;
  image?: string;
  href?: string;
  zhTitle?: string;
  enTitle?: string;
};

const placeholderTints = [
  "#3d7785",
  "#97634a",
  "#686498",
  "#497864",
  "#885769",
  "#536b94",
  "#8b764d",
];

const configuredCovers = privateSiteConfig?.about?.projectCovers ?? [];

const projectCards: ProjectCardItem[] = placeholderTints.map((tint, index) => {
  const cover = configuredCovers[index];
  if (cover) return cover;
  return { id: `slot-${index + 1}`, tint };
});

const initialStep = configuredCovers.length >= 3 ? 1 : 0;

const CURVED_ARROW_PATH =
  "M 5 49.5 C 16 47.5 29 43 40.5 34.5 C 44.5 31.5 48 28 50.5 24.5 L 44.5 18.5 C 43 17 43.8 14.2 46 13.8 C 54.5 12.2 64.5 12.5 74.5 15.2 C 76.5 15.8 77.2 18 76 19.8 C 71.2 27.2 66.8 35.2 64 42.8 C 63.2 44.8 60.5 45.2 59.2 43.4 L 55.2 37.2 C 45.2 44.5 32.5 49.8 18.5 51.6 C 12.5 52.4 7.5 51.8 4.2 51.1 C 3.4 50.9 3.8 49.7 5 49.5 Z";

const CURVED_ARROW_HIGHLIGHT =
  "M 14 48.2 C 26 45.5 38.5 40 49.5 30.8 C 51.8 28.8 54 26.2 55.5 23.8 C 52.8 25.4 49.5 28.2 46 31.2 C 36.2 39.2 25 44.5 14 48.2 Z";

function CurvedBrushArrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 80 58"
      className={
        direction === "left"
          ? "about-project-arrow-svg about-project-arrow-svg-left"
          : "about-project-arrow-svg"
      }
      aria-hidden="true"
    >
      <path d={CURVED_ARROW_PATH} className="about-project-arrow-body" />
      <path d={CURVED_ARROW_HIGHLIGHT} className="about-project-arrow-sheen" />
    </svg>
  );
}

export default function AboutProjectRing({ chinese }: { chinese: boolean }) {
  const [step, setStep] = useState(initialStep);
  const count = projectCards.length;
  const angle = 360 / count;
  const active = ((step % count) + count) % count;
  const activeCard = projectCards[active];
  const activeTitle = chinese ? activeCard.zhTitle : activeCard.enTitle;

  return (
    <div
      className="about-project-carousel"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        setStep((value) => value + direction);
      }}
    >
      <button
        type="button"
        className="about-project-arrow about-project-arrow-prev"
        aria-label={chinese ? "上一张项目卡片" : "Previous project card"}
        onClick={() => setStep((value) => value - 1)}
      >
        <CurvedBrushArrow direction="left" />
      </button>
      <div className="about-project-viewport">
        <div
          className="about-project-ring"
          style={{ "--rotation": `${-step * angle}deg` } as CSSProperties}
        >
          {projectCards.map((card, index) => (
            <div
              key={card.id}
              className="about-project-card"
              data-active={index === active}
              style={
                {
                  "--angle": `${index * angle}deg`,
                  "--card-tint": card.tint,
                } as CSSProperties
              }
            >
              {card.image &&
                (card.href ? (
                  /^https?:\/\//.test(card.href) ? (
                    <a
                      href={card.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="about-project-link"
                      aria-label={
                        chinese
                          ? `打开 ${card.zhTitle} GitHub 仓库`
                          : `Open ${card.enTitle} GitHub repository`
                      }
                    >
                      <img
                        src={card.image}
                        alt={
                          chinese ? (card.zhTitle ?? "") : (card.enTitle ?? "")
                        }
                        width={960}
                        height={540}
                        draggable={false}
                      />
                    </a>
                  ) : (
                    <Link
                      href={card.href}
                      className="about-project-link"
                      aria-label={
                        chinese
                          ? `查看${card.zhTitle}演示视频`
                          : `Watch ${card.enTitle} demo video`
                      }
                    >
                      <img
                        src={card.image}
                        alt={
                          chinese ? (card.zhTitle ?? "") : (card.enTitle ?? "")
                        }
                        width={960}
                        height={540}
                        draggable={false}
                      />
                    </Link>
                  )
                ) : (
                  <img
                    src={card.image}
                    alt={chinese ? (card.zhTitle ?? "") : (card.enTitle ?? "")}
                    width={960}
                    height={540}
                    draggable={false}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="about-project-arrow about-project-arrow-next"
        aria-label={chinese ? "下一张项目卡片" : "Next project card"}
        onClick={() => setStep((value) => value + 1)}
      >
        <CurvedBrushArrow direction="right" />
      </button>
      <output className="about-project-status">
        {activeTitle
          ? `${activeTitle} (${active + 1} / ${count})`
          : chinese
            ? `项目占位卡片 ${active + 1} / ${count}`
            : `Project placeholder ${active + 1} of ${count}`}
      </output>
    </div>
  );
}
