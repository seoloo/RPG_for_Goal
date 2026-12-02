import { invoke } from '@tauri-apps/api/core';
import { sendNotification } from '@tauri-apps/plugin-notification';

/**
 * Watches that this PC's DNS still blocks adult sites (docs/GAME_DESIGN.md
 * "리셋"). The block itself lives in Windows, set once by
 * apps/desktop/scripts/block-adult-sites.ps1, so it holds even when this agent is
 * not running. The agent can only warn when the block is gone.
 * true: blocked, false: not blocked, null: unknown (offline).
 */

const CHECK_EVERY_MS = 10 * 60_000;
const NOTIFY_EVERY_MS = 6 * 60 * 60_000;

export function startAdultFilterCheck(onChange: (active: boolean | null) => void): () => void {
  let lastNotifiedAt = 0;

  const check = async () => {
    const active = await invoke<boolean | null>('adult_filter_active').catch(() => null);
    onChange(active);
    if (active === false && Date.now() - lastNotifiedAt > NOTIFY_EVERY_MS) {
      lastNotifiedAt = Date.now();
      sendNotification({
        title: '성인 사이트 차단이 꺼져 있어요',
        body: '이 앱이 꺼져 있을 때도 막으려면 block-adult-sites.ps1을 관리자 권한으로 다시 실행하세요.',
      });
    }
  };

  void check();
  const timer = setInterval(() => void check(), CHECK_EVERY_MS);
  return () => clearInterval(timer);
}
