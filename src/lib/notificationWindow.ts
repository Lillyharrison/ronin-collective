/** Alerts are kept 30 days; a nightly database job deletes older ones. */
export const NOTIFICATION_WINDOW_DAYS = 30;
export const NOTIFICATION_LIST_LIMIT = 100;
export function notificationWindowStart(now: number = Date.now()): string {
  return new Date(now - NOTIFICATION_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
}
