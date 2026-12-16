import { site } from "./site";

/** Edit profile copy and social links here. */
export const profile = {
  name: site.name,
  greeting: `Hello, I'm ${site.name}.`,
  greetingChinese: `你好，我是 ${site.name}。`,
  poem: ["in an ocean of gluttony,", "cast a fine net"],
  socials: [{ label: "github", href: site.githubUrl }],
};
