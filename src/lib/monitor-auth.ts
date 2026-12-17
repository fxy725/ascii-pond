import crypto from "node:crypto";

export const MONITOR_COOKIE_NAME = "kakaa_monitor";

function getSecret(): string {
  return (process.env.MONITOR_SECRET ?? "").trim();
}

export function isMonitorEnabled(): boolean {
  return getSecret().length >= 6;
}

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value).digest();
}

export function createMonitorToken(): string {
  const secret = getSecret();
  if (!secret) return "";
  return crypto
    .createHmac("sha256", secret)
    .update("kakaa-monitor-session-v1")
    .digest("hex");
}

export function verifyMonitorPassword(input: string): boolean {
  const secret = getSecret();
  if (!secret || !input) return false;
  return crypto.timingSafeEqual(sha256(input), sha256(secret));
}

export function isMonitorCookieValid(cookieValue: string | undefined): boolean {
  if (!cookieValue || !isMonitorEnabled()) return false;
  const expected = createMonitorToken();
  if (!expected) return false;
  return crypto.timingSafeEqual(sha256(cookieValue), sha256(expected));
}
