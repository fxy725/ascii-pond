"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import AboutProjectRing from "./AboutProjectRing";
import GameLibrary from "./GameLibrary";
import RegistrationFooter from "./RegistrationFooter";
import { useLanguage } from "./LanguageProvider";
import { aboutContacts, aboutContent, aboutNailong } from "@/content/about";
import { gameCatalog } from "@/content/game-library";

const stack = [
  {
    name: "C#",
    color: "violet",
    icon: "csharp.png",
    href: "https://learn.microsoft.com/zh-cn/dotnet/csharp/",
  },
  {
    name: "C++",
    color: "blue",
    icon: "cpp.png",
    href: "https://www.open-std.org/jtc1/sc22/wg21/",
  },
  {
    name: "Lua",
    color: "indigo",
    icon: "lua.png",
    href: "https://www.lua.org/",
  },
  {
    name: "Unity",
    color: "slate",
    icon: "unity.png",
    href: "https://unity.com/",
  },
  {
    name: "Godot",
    color: "teal",
    icon: "godot.png",
    href: "https://godotengine.org/",
  },
];

const PUZZLE_LEFT_PATH =
  "M 11 4 Q 125 2.5 239 4 Q 244 4.2 244 9 L 244 19.5 C 244 21.5 247.5 21.8 249.5 20.2 C 253 17.4 260 19.6 260 27 C 260 34.4 253 36.6 249.5 33.8 C 247.5 32.2 244 32.5 244 34.5 L 244 45 Q 244 50 239 50.2 Q 125 51.5 11 50 Q 5 49.8 5 44.5 Q 3.8 27 5 9.5 Q 5.2 4.2 11 4 Z";

const PUZZLE_RIGHT_PATH =
  "M 10 4 Q 130 2.5 245 4 Q 251 4.2 251 9.5 Q 252.2 27 251 44.5 Q 250.8 49.8 245 50 Q 130 51.5 10 50 Q 4.5 49.8 4.5 45 L 4.5 34.5 C 4.5 32.5 8 32.2 10 33.8 C 13.5 36.6 20.5 34.4 20.5 27 C 20.5 19.6 13.5 17.4 10 20.2 C 8 21.8 4.5 21.5 4.5 19.5 L 4.5 9 Q 4.5 4.2 10 4 Z";

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted clipboard contexts.
    }
  }
  try {
    const input = document.createElement("textarea");
    input.value = text;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
}

export default function About() {
  const { chinese } = useLanguage();
  const reduceMotion = useReducedMotion();
  const copy = aboutContent[chinese ? "zh" : "en"];
  const [toast, setToast] = useState<{
    count: number;
    email: string;
    ok: boolean;
    fromBottom: boolean;
  } | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async (email: string) => {
    const ok = await copyText(email);
    const fromBottom =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 1023px)").matches;
    setToast((prev) => ({
      count: (prev?.count ?? 0) + 1,
      email,
      ok,
      fromBottom,
    }));
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setToast(null);
    }, 2200);
  }, []);

  return (
    <main className="about-page games-page" lang={chinese ? "zh-CN" : "en"}>
      <header
        className="games-profile about-hero"
        data-has-media={aboutNailong ? "true" : "false"}
      >
        <h1 className="sr-only">{copy.greeting}</h1>
        <div className="about-hero-text">
          <div className="about-hero-bio">
            <p>{copy.bioFirst}</p>
            <p>{copy.bioSecond}</p>
            <p className="about-hero-note">{copy.bioContactNote}</p>
          </div>
        </div>
        {aboutNailong && (
          <div className="about-hero-media">
            <img
              src={aboutNailong.dark}
              alt="KaKaa"
              width={585}
              height={613}
              className="about-nailong about-nailong-dark"
            />
            <img
              src={aboutNailong.light}
              alt="KaKaa"
              width={585}
              height={613}
              className="about-nailong about-nailong-light"
            />
          </div>
        )}
      </header>
      <section aria-labelledby="contact-heading" className="about-section">
        <h2 id="contact-heading" className="about-section-title">
          {copy.contact}
        </h2>
        <ul className="about-contacts">
          {aboutContacts.map(({ id, email, label, icon, piece, color }) => (
            <li
              key={id}
              data-piece={piece}
              data-color={color}
              className="about-contact-piece"
            >
              <button
                type="button"
                className="about-contact-button"
                onClick={() => void handleCopy(email)}
                aria-label={
                  chinese
                    ? `复制 ${label} 邮箱 ${email}`
                    : `Copy ${label} email ${email}`
                }
              >
                <svg
                  className="about-contact-shape"
                  viewBox={piece === "left" ? "0 0 264 54" : "0 0 256 54"}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d={piece === "left" ? PUZZLE_LEFT_PATH : PUZZLE_RIGHT_PATH}
                    fill="var(--piece-fill)"
                  />
                </svg>
                <span className="about-contact-badge" aria-hidden="true">
                  <img src={icon} alt="" width={18} height={18} />
                </span>
                <span className="about-contact-value">{email}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="stack-heading" className="about-section">
        <h2 id="stack-heading" className="about-section-title">
          {copy.stack}
        </h2>
        <ul className="about-tech-stack">
          {stack.map(({ name, color, icon, href }) => (
            <li key={name} data-color={color}>
              <a href={href}>
                <img
                  src={`/icons/tech/${icon}`}
                  alt=""
                  width={26}
                  height={26}
                />
                <span>{name}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="projects-heading" className="about-section">
        <h2 id="projects-heading" className="about-section-title">
          {copy.projects}
        </h2>
        <AboutProjectRing chinese={chinese} />
      </section>
      {gameCatalog.size > 0 && (
        <section aria-labelledby="collection-heading" className="about-section">
          <h2 id="collection-heading" className="about-section-title">
            {copy.collection}
          </h2>
          <GameLibrary chinese={chinese} />
        </section>
      )}
      <RegistrationFooter />

      <div className="copy-toast-wrap" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.div
              key="copy-toast"
              role="status"
              className="copy-toast"
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: toast.fromBottom ? 16 : -8, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: toast.fromBottom ? 12 : -6, scale: 0.97 }
              }
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <span
                key={toast.count}
                className={
                  toast.count > 1
                    ? "copy-toast-inner copy-toast-bump"
                    : "copy-toast-inner"
                }
              >
                {toast.ok && (
                  <svg
                    className="copy-toast-icon"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                )}
                <span>{toast.ok ? copy.copied : copy.copyFailed}</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </main>
  );
}
