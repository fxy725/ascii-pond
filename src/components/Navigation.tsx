"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ThemeButton } from "./ThemeProvider";
import { LanguageButton } from "./LanguageButton";
import { useLanguage } from "./LanguageProvider";
import { site } from "@/content/site";

type NavIconKey = "pond" | "demo" | "about";

type NavLinkItem = {
  href: string;
  title: string;
  mobileTitle: string;
  chineseTitle: string;
  chineseMobileTitle: string;
  icon?: NavIconKey;
  hidden?: boolean;
};

const links: NavLinkItem[] = [
  {
    href: "/",
    title: "pond",
    mobileTitle: "Home",
    chineseTitle: "池塘",
    chineseMobileTitle: "首页",
    icon: "pond",
  },
  {
    href: "/demo",
    title: "demo",
    mobileTitle: "Demo",
    chineseTitle: "演示",
    chineseMobileTitle: "演示",
    icon: "demo",
  },
  {
    href: "/about",
    title: "about",
    mobileTitle: "About",
    chineseTitle: "关于",
    chineseMobileTitle: "关于",
    icon: "about",
  },
];

// Phosphor Icons Bold (MIT), matching ThemeButton & LanguageButton weight and 15px scale.
const navIconPaths: Record<NavIconKey, string> = {
  pond: "M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z",
  demo: "M234.49,111.07,90.41,22.94A20,20,0,0,0,60,39.87V216.13a20,20,0,0,0,30.41,16.93l144.08-88.13a19.82,19.82,0,0,0,0-33.86ZM84,208.85V47.15L216.16,128Z",
  about:
    "M234.38,210a123.36,123.36,0,0,0-60.78-53.23,76,76,0,1,0-91.2,0A123.36,123.36,0,0,0,21.62,210a12,12,0,1,0,20.77,12c18.12-31.32,50.12-50,85.61-50s67.49,18.69,85.61,50a12,12,0,0,0,20.77-12ZM76,96a52,52,0,1,1,52,52A52.06,52.06,0,0,1,76,96Z",
};

function NavTabIcon({ name }: { name: NavIconKey }) {
  return (
    <span className="desktop-nav-icon" aria-hidden="true">
      <svg
        width="15"
        height="15"
        viewBox="0 0 256 256"
        fill="currentColor"
      >
        <path d={navIconPaths[name]} />
      </svg>
    </span>
  );
}
const foreground = "var(--foreground-color)";
const muted = "color-mix(in srgb, var(--foreground-color) 35%, transparent)";
const iconColor =
  "color-mix(in srgb, var(--foreground-color) 50%, transparent)";

export default function Navigation() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const { chinese, toggleLanguage } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 80);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  const active = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
  return (
    <>
      <nav
        data-koi-avoid="true"
        aria-label="Main"
        lang={chinese ? "zh-CN" : "en"}
        className="desktop-navigation font-geistMono"
        style={{
          color: "var(--foreground-color)",
        }}
      >
        <motion.div
          initial={false}
          animate={{
            columnGap: scrolled ? "20px" : "32px",
          }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 180, damping: 28 }
          }
          className="desktop-navigation-inner"
          data-scrolled={scrolled}
        >
          <div
            aria-hidden="true"
            className="desktop-navigation-surface"
            style={{
              background:
                "color-mix(in srgb, var(--background-color) 62%, transparent)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
            }}
          />
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active(link.href) ? "page" : undefined}
              className={[
                active(link.href) ? "active" : "",
                chinese ? "navigation-chinese" : "",
              ].join(" ")}
            >
              {link.icon && <NavTabIcon name={link.icon} />}
              <span className="desktop-nav-label">
                {chinese ? link.chineseTitle : link.title}
              </span>
            </Link>
          ))}
          <span data-koi-ignore="true" className="navigation-actions">
            <ThemeButton />
            <LanguageButton chinese={chinese} onToggle={toggleLanguage} />
          </span>
        </motion.div>
      </nav>
      <div className="mobile-navigation">
        <button
          type="button"
          className="mobile-toggle font-inter"
          // Inline styles retain both aliases when the CSS optimizer merges prefixes.
          style={{
            background:
              "color-mix(in srgb, var(--foreground-color) 6%, transparent)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
          }}
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          <span>{site.name}</span>
          <div className="relative" style={{ width: "5vw", height: "5vw" }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={open ? "close" : "grid"}
                className="absolute inset-0"
                initial={{ opacity: 0, rotate: open ? 45 : -45 }}
                animate={{ opacity: 1, rotate: 0 }}
                exit={{ opacity: 0, rotate: open ? 45 : -45 }}
                transition={{ duration: 0.18 }}
              >
                {open ? (
                  <svg
                    style={{ width: "4vw", height: "4vw" }}
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke={iconColor}
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  >
                    <path d="M3 3L13 13M13 3L3 13" />
                  </svg>
                ) : (
                  <svg
                    style={{ width: "4vw", height: "4vw" }}
                    viewBox="0 0 16 16"
                    fill={iconColor}
                  >
                    <circle cx="4" cy="4" r="1.5" />
                    <circle cx="12" cy="4" r="1.5" />
                    <circle cx="4" cy="12" r="1.5" />
                    <circle cx="12" cy="12" r="1.5" />
                  </svg>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            lang={chinese ? "zh-CN" : "en"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 flex flex-col lg:hidden"
            style={{ backgroundColor: "var(--background-color)" }}
          >
            <div className="flex-1 flex flex-col items-center justify-center gap-[0.5vh]">
              {links.map((link, index) => (
                <motion.div
                  key={link.href}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.07 * index + 0.08,
                    duration: 0.28,
                    ease: "easeOut",
                  }}
                >
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`mobile-navigation-link font-playfairDisplay font-bold text-[14vw] leading-[17vw] block text-center ${chinese ? "navigation-chinese" : ""}`}
                    style={{ color: foreground }}
                  >
                    {chinese ? link.chineseMobileTitle : link.mobileTitle}
                  </Link>
                </motion.div>
              ))}
            </div>
            <div className="flex-shrink-0 flex justify-center items-center gap-[8vw] pb-[10vh]">
              <a
                href={site.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-inter text-[3.5vw] tracking-wide flex items-center gap-[1.5vw]"
                style={{ color: muted }}
              >
                GitHub
                <svg
                  width="3vw"
                  height="3vw"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                  <path d="M9 18c-4.51 2-5-2-7-2" />
                </svg>
              </a>
              <ThemeButton
                size="4.5vw"
                className="cursor-pointer"
                style={{ color: muted }}
              />
              <LanguageButton
                chinese={chinese}
                onToggle={toggleLanguage}
                size="4.5vw"
                className="cursor-pointer"
                style={{ color: muted }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
