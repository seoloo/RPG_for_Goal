import { formatMinutes } from '@/lib/format';

/** What the boss knows about you today (all from server values, plus the device hour). */
export interface TauntContext {
  studiedMinutes: number;
  remainingMinutes: number;
  /** minutes left in the game day minus the remaining quota; below 0 the day is lost */
  slackMinutes: number | null;
  streak: number;
  hp: number;
  maxHp: number;
  /** days to the exam boss's deadline, null without one */
  raidDaysLeft: number | null;
  raidEnraged: boolean;
  /** local hour of the device, 0-23 */
  hour: number;
}

/** Said to your face while you are not studying. Harsh on purpose: it is the boss talking. */
const IDLE_LINES = [
  '또 폰 보러 가지? 다 알아.',
  '어제도 "내일부터"였잖아.',
  '5분만 쉰다며. 몇 번째 5분이야?',
  '남들은 지금도 앞서가는 중이야.',
  '포기해. 너도 편하고 나도 편하고.',
  '계획만 세우는 거, 이제 안 지겨워?',
  '의지만 있으면 된다며? 의지는 어디 갔어?',
  '네가 미룬 시간이 전부 내 HP야.',
  '앉기만 하면 되는데, 그게 그렇게 어려워?',
  '변명은 벌써 준비해 뒀지?',
  '1년 뒤에도 넌 똑같은 자리일걸.',
  '합격? 그건 공부하는 사람 얘기지.',
  '오늘도 내가 이기는 날이네.',
  '그 목표, 진짜 네 거 맞아?',
  '유튜브 하나만 더 보고 하자~ 응?',
  '시작이 반이라며. 넌 0이야.',
  '네가 쉬는 동안 난 계속 강해져.',
  '결심은 많이 했지. 실천은?',
];

/** Lines built from today's numbers: the ones that sting. */
function contextLines(c: TauntContext): string[] {
  const lines: string[] = [];
  if (c.remainingMinutes > 0) {
    if (c.studiedMinutes === 0) {
      lines.push('오늘 공부 0분. 기록 세우는 중이야?', '아직 한 글자도 안 봤지? 다 보여.');
    }
    lines.push(`할당량 ${formatMinutes(c.remainingMinutes)} 남았는데 여유 부릴 때야?`);
    if (c.slackMinutes !== null && c.slackMinutes < 0) {
      lines.push('오늘은 이미 끝났어. 내 승리다.', '이제 와서 해도 늦었어. 실패 확정이야.');
    } else if (c.slackMinutes !== null && c.slackMinutes <= 120) {
      lines.push(
        `여유 ${formatMinutes(c.slackMinutes)}. 이제 진짜 끝이 보이네.`,
        '조금만 더 미뤄 봐. 오늘 HP는 내 거야.',
      );
    }
  }
  if (c.streak > 0) {
    lines.push(`연속 ${c.streak}일? 오늘 내가 끊어 줄게.`, `${c.streak}일 쌓은 거, 하루면 무너져.`);
  } else {
    lines.push('연속 0일. 시작도 못 했네.');
  }
  if (c.maxHp > 0 && c.hp / c.maxHp < 0.4) {
    lines.push(`HP ${c.hp}… 한 번만 더 실패하면 쓰러진다.`, '쓰러지면 XP 20%가 날아가. 알지?');
  }
  if (c.raidDaysLeft !== null) {
    if (c.raidDaysLeft <= 14) lines.push(`시험까지 ${c.raidDaysLeft}일. 그때 가서 울지 마.`);
    else lines.push(`시험까지 ${c.raidDaysLeft}일? 그거 금방 와.`);
  }
  if (c.raidEnraged) lines.push('진도 늦은 거 다 보여. 시험장에서 보자.');
  if (c.hour >= 22 || c.hour < 4) lines.push(`벌써 ${c.hour}시. 오늘도 이렇게 끝나네.`);
  else if (c.hour >= 4 && c.hour < 10) lines.push('아침부터 누워 있을 거야?');
  return lines;
}

/** Everything the resting boss may say right now; data-based lines are weighted double. */
export function idleTaunts(c: TauntContext): string[] {
  const own = contextLines(c);
  return [...IDLE_LINES, ...own, ...own];
}

/** What the boss groans while you hit it, by how much HP it has left (0..1). */
export function hurtLines(hpRatio: number): string[] {
  if (hpRatio > 0.6) return ['그 정도로 날 잡겠다고?', '금방 지칠걸?', '폰 알림 왔다~ 안 봐?'];
  if (hpRatio > 0.25) return ['윽… 제법인데?', '잠깐! 조금만 쉬었다 해!', '이, 이럴 리가…'];
  return ['안 돼… 여기서 끝낼 순 없어!', '폰 한 번만 보고 와…!', '제발… 내일 해…!'];
}

/** Random pick that avoids repeating the last line. */
export function pickLine(lines: readonly string[], last: string | null): string | null {
  if (lines.length === 0) return null;
  for (let i = 0; i < 4; i += 1) {
    const line = lines[Math.floor(Math.random() * lines.length)] ?? null;
    if (line !== last) return line;
  }
  return lines[0] ?? null;
}
