import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import MonitorDashboard from "@/components/MonitorDashboard";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Monitor",
  robots: { index: false, follow: false },
};

export default async function MonitorPage() {
  if (!isMonitorEnabled()) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(MONITOR_COOKIE_NAME)?.value;
  const authenticated = isMonitorCookieValid(token);

  return <MonitorDashboard initialAuthenticated={authenticated} />;
}
