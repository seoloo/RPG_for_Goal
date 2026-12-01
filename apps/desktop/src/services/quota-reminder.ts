import { sendNotification } from '@tauri-apps/plugin-notification';
import type { TodayStatus } from '@rpg/api';
import { api } from '../lib/api';

/**
 * Windows toast for "1 hour of slack left today". Same rule as the PWA push
 * (docs/GAME_DESIGN.md ch.9): remind once per game day while 0 <= slack <= 60.
 * The day boundary and slack come from the server; this file never computes them.
 */

const CHECK_MS = 60_000;
const REMIND_SLACK_MINUTES = 60;
/** Last game day (server localDay) that got a reminder, so a restart does not repeat it. */
const LAST_DAY_KEY = 'rpg.quota-reminder-day';

/** Negative slack means the day is already lost: "1 hour left" would be false. */
export function isReminderDue(status: TodayStatus): boolean {
  return (
    status.remainingMinutes > 0 &&
    status.slackMinutes >= 0 &&
    status.slackMinutes <= REMIND_SLACK_MINUTES
  );
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

/** Wording matches supabase/functions/send-quota-reminders/message.ts. */
function reminderBody(remainingMinutes: number): string {
  return `남은 공부 ${formatMinutes(remainingMinutes)}. 지금 시작해야 오늘 목표를 채울 수 있어요.`;
}

/** Polls today's status about once a minute while the agent runs. */
export function startQuotaReminder(): () => void {
  let stopped = false;
  let checking = false;

  const check = async () => {
    if (checking) return;
    checking = true;
    try {
      const status = await api.reports.today();
      if (stopped || !isReminderDue(status)) return;
      if (localStorage.getItem(LAST_DAY_KEY) === status.localDay) return;
      // Record first: a crash right after showing must not show it again.
      localStorage.setItem(LAST_DAY_KEY, status.localDay);
      sendNotification({
        title: '오늘 할당량까지 1시간 남음',
        body: reminderBody(status.remainingMinutes),
      });
    } catch {
      // Offline or signed out for a moment: the next tick tries again.
    } finally {
      checking = false;
    }
  };

  void check();
  const timer = setInterval(() => void check(), CHECK_MS);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
