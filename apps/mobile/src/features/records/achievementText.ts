import type { Achievement, AchievementMetric } from '@rpg/api';
import { formatMinutes } from '@/lib/format';

/** Mark and colour of a badge family, shown inside its medal. */
export const METRIC_LOOK: Readonly<Record<AchievementMetric, { mark: string; color: string }>> = {
  kept_days: { mark: '✓', color: '#7b955c' },
  best_streak: { mark: '≫', color: '#c08a5c' },
  study_minutes: { mark: '∑', color: '#5f7b93' },
  best_day_minutes: { mark: '☼', color: '#c4a26b' },
  best_day_percent: { mark: '↑', color: '#c9575b' },
  bosses_defeated: { mark: '♛', color: '#8b7aa8' },
  goals_achieved: { mark: '⚑', color: '#a8875a' },
  level: { mark: '▲', color: '#6e8f8a' },
};

/** A metric value the way its badge talks about it: "37시간 12분", "5일", "Lv.7". */
export function metricValue(metric: AchievementMetric, value: number): string {
  switch (metric) {
    case 'study_minutes':
    case 'best_day_minutes':
      return formatMinutes(value);
    case 'best_day_percent':
      return `${value}%`;
    case 'level':
      return `Lv.${value}`;
    case 'bosses_defeated':
      return `${value}회`;
    case 'goals_achieved':
      return `${value}개`;
    default:
      return `${value}일`;
  }
}

/** "37시간 12분 / 100시간" for a badge still ahead. */
export function progressText(a: Achievement): string {
  return `${metricValue(a.metric, Math.min(a.value, a.threshold))} / ${metricValue(a.metric, a.threshold)}`;
}
