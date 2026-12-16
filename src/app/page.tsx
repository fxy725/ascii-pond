import PondHome from "@/components/PondHome";
import { pageMetadata } from "@/lib/site-metadata";
import { site } from "@/content/site";

export const metadata = pageMetadata(site.name, "/");

export default function HomePage() {
  return <PondHome />;
}
