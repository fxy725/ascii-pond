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
        className="about-project-arrow"
        aria-label={chinese ? "上一张项目卡片" : "Previous project card"}
        onClick={() => setStep((value) => value - 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m15 5-7 7 7 7" />
        </svg>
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
        className="about-project-arrow"
        aria-label={chinese ? "下一张项目卡片" : "Next project card"}
        onClick={() => setStep((value) => value + 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 5 7 7-7 7" />
        </svg>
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
