import { privateSiteConfig } from "@/lib/private-config";
import { profile } from "./profile";

export type AboutContact = {
  id: "gmail" | "qq";
  email: string;
  label: string;
  icon: string;
  piece: "left" | "right";
  color: "crimson" | "amber";
};

const defaultContacts: AboutContact[] = [
  {
    id: "gmail",
    email: "hello@example.com",
    label: "Gmail",
    icon: "/icons/contact/gmail.svg",
    piece: "left",
    color: "crimson",
  },
  {
    id: "qq",
    email: "contact@example.com",
    label: "QQ Mail",
    icon: "/icons/contact/qqmail.png",
    piece: "right",
    color: "amber",
  },
];

export const aboutContacts: AboutContact[] =
  privateSiteConfig?.about?.contacts ?? defaultContacts;

export const aboutNailong = privateSiteConfig?.about?.nailong ?? null;

const zhBio = privateSiteConfig?.about?.bio?.zh;
const enBio = privateSiteConfig?.about?.bio?.en;

export const aboutContent = {
  zh: {
    greeting: profile.greetingChinese,
    bioFirst:
      zhBio?.bioFirst ??
      "我是一名热爱编程与互动体验的开发者，欢迎来到我的个人主页。",
    bioSecond:
      zhBio?.bioSecond ??
      "这里用于展示我的技术栈、互动项目与游戏演示。你可以将个人配置写入本地 .local/site-config.json 以替换为自己的内容。",
    bioContactNote:
      zhBio?.bioContactNote ?? "以下是我的联系方式，点按即可复制。",
    contact: "联系",
    copied: "已复制",
    copyFailed: "复制失败，请手动复制",
    stack: "技术栈",
    projects: "项目",
    collection: "游戏库",
  },
  en: {
    greeting: profile.greeting,
    bioFirst:
      enBio?.bioFirst ??
      "I am a developer interested in programming and interactive experiences.",
    bioSecond:
      enBio?.bioSecond ??
      "This site showcases my tech stack, interactive projects, and game demos. Add a local .local/site-config.json to customize it with your own details.",
    bioContactNote:
      enBio?.bioContactNote ?? "Here are my contacts — click to copy.",
    contact: "Contact",
    copied: "Copied",
    copyFailed: "Copy failed",
    stack: "Tech stack",
    projects: "Projects",
    collection: "Game library",
  },
};
