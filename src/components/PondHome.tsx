"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { profile } from "@/content/profile";
import { privateSiteConfig } from "@/lib/private-config";
import PondCanvas from "./PondCanvas";
import { useTheme } from "./ThemeProvider";
import { useLanguage } from "./LanguageProvider";

function Poem() {
  return (
    <span lang="en">
      {profile.poem[0]}
      <br />
      {profile.poem[1]}
      <span
        aria-hidden="true"
        className="ml-1 inline-block h-[1em] w-[0.55em] translate-y-[0.15em] animate-blink bg-foreground motion-reduce:animate-none"
      />
    </span>
  );
}
function Biography({ mobile = false }: { mobile?: boolean }) {
  const { chinese } = useLanguage();
  const customHome = chinese
    ? privateSiteConfig?.home?.zh
    : privateSiteConfig?.home?.en;
  return (
    <>
      <h1>{customHome?.greeting ?? (chinese ? "你好，" : "Hello.")}</h1>
      {customHome ? (
        <>
          <p>
            {customHome.schoolPrefix}
            {customHome.schoolUrl ? (
              <a
                href={customHome.schoolUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[color-mix(in_srgb,var(--foreground-color)_35%,transparent)] decoration-1 underline-offset-[5px] outline-none transition-opacity duration-150 hover:decoration-foreground focus-visible:decoration-foreground"
              >
                {customHome.schoolName}
              </a>
            ) : (
              customHome.schoolName
            )}
            {customHome.schoolSuffix}
          </p>
          <p>{customHome.bioLine}</p>
        </>
      ) : (
        <p>
          {chinese
            ? "这是一片安静的数字池塘，用于展示互动实验、技术栈与项目演示。"
            : "A quiet digital pond for interactive experiments, tech stack, and project demos."}
        </p>
      )}
      <p className={mobile ? "mt-2" : "mt-[1.5vh]"}>
        {profile.socials.map((social, index) => (
          <span key={social.label}>
            {index > 0 && <span className="opacity-40"> / </span>}
            <a
              className="social-link"
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {social.label}
            </a>
          </span>
        ))}
      </p>
    </>
  );
}

export default function PondHome() {
  const { chinese } = useLanguage();
  const { light } = useTheme();
  const [stats, setStats] = useState({ koi: 0, pellets: 0 });
  useEffect(() => {
    const previous = document.documentElement.style.overflow;
    const overscroll = document.documentElement.style.overscrollBehavior;
    document.documentElement.style.overscrollBehavior = "none";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
      document.documentElement.style.overscrollBehavior = overscroll;
    };
  }, []);
  return (
    <div
      id="mainPage"
      lang={chinese ? "zh-CN" : "en"}
      className={`relative h-[100dvh] w-full overflow-hidden bg-background transition-colors duration-300 ${chinese ? "localized-home" : ""}`}
    >
      <PondCanvas
        light={light}
        onStats={setStats}
        className="absolute inset-0 h-full w-full"
      />
      <main className="relative z-20 flex h-full flex-col">
        <header className="mx-auto w-full px-6 lg:px-[20vw] flex h-full flex-col justify-end gap-8 lg:hidden bg-transparent pb-12 pt-28 font-geistMono text-foreground [@media(max-height:640px)]:gap-5 [@media(max-height:640px)]:pb-8">
          <motion.blockquote
            data-koi-avoid="true"
            className="text-[13px] lowercase leading-relaxed tracking-[0.02em]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ duration: 0.4 }}
          >
            <Poem />
          </motion.blockquote>
          <motion.div
            data-koi-avoid="true"
            className="flex flex-col gap-3 text-[14px] leading-[1.6]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Biography mobile />
          </motion.div>
        </header>
        <header className="mx-auto w-full px-6 lg:px-[20vw] relative flex h-full flex-col justify-end gap-10 max-lg:hidden bg-transparent pb-32 pt-32 text-foreground [@media(max-height:720px)]:gap-6 [@media(max-height:720px)]:pb-12 [@media(max-height:720px)]:pt-20">
          {stats.koi > 0 && (
            <div
              data-koi-avoid="true"
              aria-hidden="true"
              className="pond-stats font-geistMono text-[11px] leading-relaxed tabular-nums"
            >
              <div className="opacity-[0.32]">{stats.koi}</div>
              <motion.div
                key={stats.pellets}
                initial={{ opacity: 1 }}
                animate={{ opacity: 0.32 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
              >
                {stats.pellets}
              </motion.div>
            </div>
          )}
          <motion.blockquote
            data-koi-avoid="true"
            className="font-geistMono text-[14px] lowercase leading-relaxed tracking-[0.02em]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ duration: 0.4 }}
          >
            <Poem />
          </motion.blockquote>
          <motion.div
            data-koi-avoid="true"
            className="cited-prose max-w-[54rem] font-geistMono text-[15px] leading-[max(22px,3vh)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Biography />
          </motion.div>
        </header>
      </main>
    </div>
  );
}
