import Demo from "@/components/Demo";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata("Demo", "/demo");

export default function DemoPage() {
  return <Demo />;
}
