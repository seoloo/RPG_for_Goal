// Notification shown on the device. The service worker (apps/mobile/public/sw.js)
// reads these fields.

export interface ReminderMessage {
  title: string;
  body: string;
  /** Opened when the notification is tapped. */
  url: string;
  /** Same tag replaces an older reminder instead of stacking. */
  tag: string;
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function quotaReminder(remainingMinutes: number): ReminderMessage {
  return {
    title: '오늘 할당량까지 1시간 남음',
    body: `남은 공부 ${formatMinutes(remainingMinutes)}. 지금 시작해야 오늘 목표를 채울 수 있어요.`,
    url: '/',
    tag: 'quota-reminder',
  };
}
