import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import MonitorDashboard from "@/components/MonitorDashboard";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";
import { getMonitorStats } from "@/lib/monitor-store";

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
  const initialStats = authenticated
    ? getMonitorStats({ rangeDays: 30, includeBots: false })
    : null;

  return (
    <MonitorDashboard
      initialAuthenticated={authenticated}
      initialStats={initialStats}
    />
  );
}
