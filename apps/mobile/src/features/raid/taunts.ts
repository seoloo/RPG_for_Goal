import { formatMinutes } from '@/lib/format';
import { HURT_LINES, IDLE_LINES } from './tauntLines';

/** What the boss knows about you today (all from server values, plus the device hour). */
export interface TauntContext {
  studiedMinutes: number;
  remainingMinutes: number;
  /** minutes left in the game day minus the remaining quota; below 0 the day is lost */
  slackMinutes: number | null;
  /** the goal you are behind on (or the exam boss's goal) */
  goalTitle: string | null;
  streak: number;
  hp: number;
  maxHp: number;
  /** days to the exam boss's deadline, null without one */
  raidDaysLeft: number | null;
  raidEnraged: boolean;
  /** the exam lord raged after standing through the overtime (display only) */
  lordRaging: boolean;
  /** local hour of the device, 0-23 */
  hour: number;
}

/** Lines built from today's numbers and your goal: the ones that sting. */
function contextLines(c: TauntContext): string[] {
  const lines: string[] = [];
  const goal = c.goalTitle ? `'${c.goalTitle}'` : null;

  if (goal) {
    lines.push(
      `${goal} 붙는다며? 이 속도로?`,
      `${goal} 떨어지면 뭐라고 변명할 건데?`,
      `${goal} 합격자 명단에 네 이름은 없겠네.`,
      `${goal} 교재, 먼지 쌓이는 중이야.`,
      `${goal}? 이름만 거창하네.`,
      `${goal} 교재 아직 비닐도 안 뜯었지?`,
      `${goal} 시험장에서 멍때릴 예정이네.`,
      `${goal}, 넌 접수만 하는 사람이야.`,
    );
  }
  if (c.remainingMinutes > 0) {
    if (c.studiedMinutes === 0) {
      lines.push(
        '오늘 공부 0분. 기록 세우는 중이야?',
        goal ? `오늘 0분. ${goal} 포기한 거지?` : '오늘 0분. 포기한 거지?',
      );
    }
    lines.push(`할당량 ${formatMinutes(c.remainingMinutes)} 남았는데 여유 부릴 때야?`);
    if (c.slackMinutes !== null && c.slackMinutes < 0) {
      lines.push('오늘은 실패 확정. 새벽 6시에 네 HP 가져간다.', '이제 와서 해도 늦었어. 내 승리야.');
    } else if (c.slackMinutes !== null && c.slackMinutes <= 120) {
      lines.push(
        `여유 ${formatMinutes(c.slackMinutes)}. 놓치면 HP 깎이는 거 알지?`,
        '조금만 더 미뤄 봐. 오늘 HP는 내 거야.',
      );
    }
  }
  if (c.streak > 0) {
    lines.push(`연속 ${c.streak}일? 오늘 내가 끊어 줄게.`, `${c.streak}일 쌓은 노력, 오늘 하루로 0 만들어 줄게.`);
  } else {
    lines.push('연속 0일. 시작도 못 했네.');
  }
  if (c.maxHp > 0 && c.hp / c.maxHp < 0.4) {
    lines.push(`HP ${c.hp}… 한 번만 더 실패하면 쓰러진다.`, '쓰러지면 XP 20%가 날아가. 알지?');
  }
  if (c.raidDaysLeft !== null && c.raidDaysLeft >= 0) {
    const d = c.raidDaysLeft;
    if (d <= 7) lines.push(`D-${d}. 일주일도 안 남았어. 기적은 없어.`);
    else if (d <= 30) lines.push(`D-${d}. 남은 날보다 남은 범위가 더 많지?`, `시험까지 ${d}일. 하루에 한 번씩 기회를 버리는 중이야.`);
    else lines.push(`시험까지 ${d}일? 그 "아직 멀었다"가 널 떨어뜨려.`);
  }
  if (c.lordRaging) {
    lines.push(
      '추가 전투까지 다 버텼다고? 이제부터가 진짜다.',
      '감히 나를 화나게 해? 오늘 밤은 못 잔다.',
      '여기까지 온 놈은 오랜만이야. 그래서 더 짓밟고 싶어.',
      '세 시간 넘게 버틴 건 인정. 근데 시험장은 더 길어.',
    );
  }
  if (c.raidEnraged) lines.push('진도 늦은 거 다 보여. 시험장에서 보자.', '이 진도로는 시험 범위 절반도 못 봐.');
  if (c.hour >= 22 || c.hour < 4) lines.push(`벌써 ${c.hour}시. 오늘도 이렇게 끝나네.`, '새벽 감성으로 다짐만 하고 자겠지.');
  else if (c.hour >= 4 && c.hour < 10) lines.push('아침부터 누워 있을 거야? 합격자는 벌써 책상 앞이야.');
  return lines;
}

/** Everything the resting boss may say right now; data-based lines are weighted double. */
export function idleTaunts(c: TauntContext): string[] {
  const own = contextLines(c);
  return [...IDLE_LINES, ...own, ...own];
}

export function hurtLines(hpRatio: number): readonly string[] {
  if (hpRatio > 0.6) return HURT_LINES.strong;
  if (hpRatio > 0.25) return HURT_LINES.shaken;
  return HURT_LINES.desperate;
}
