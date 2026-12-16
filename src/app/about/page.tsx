import About from "@/components/About";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata("About", "/about");

export default function AboutPage() {
  return <About />;
}
