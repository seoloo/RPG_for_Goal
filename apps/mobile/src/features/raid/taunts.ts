import { formatMinutes } from '@/lib/format';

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
  /** local hour of the device, 0-23 */
  hour: number;
}

/**
 * Said to your face while you are not studying. Harsh on purpose and aimed at
 * the goal: it is the boss talking, and the point is to make you sit down.
 */
const IDLE_LINES = [
  // procrastination
  '5분만 쉰다며. 몇 번째 5분이야?',
  '미룬다고 나중에 하게 되진 않아. 그냥 안 하는 거야.',
  '어제의 너도 "오늘은 한다"고 했어.',
  '오늘 안 걸으면 내일은 뛰어야 해. 뛸 자신 있어?',
  '동기부여 영상 볼 시간에 한 문제라도 풀지 그래?',
  '네가 바꿀 수 있는 건 지금 이 30분뿐이야. 그것도 버릴 거야?',
  '앉기만 하면 되는데, 그게 그렇게 어려워?',
  '네가 미룬 시간이 전부 내 HP야.',
  // the exam and the goal
  '합격자들은 지금 이 시간에도 문제 풀고 있어.',
  '불합격 문자 받는 상상, 해 봤어? 곧 현실이야.',
  '응시료만 또 날리겠네.',
  '재시험 접수 화면, 곧 익숙해질 거야.',
  '"다음에 붙으면 되지"… 그 말 몇 번째야?',
  '시험지 받았는데 아는 문제가 하나도 없으면 어떡할래?',
  '넌 목표가 있는 게 아니라 소원이 있는 거야.',
  '합격 후기 읽을 시간은 있고 공부할 시간은 없어?',
  '오늘 0분이면 시험날 0점이야.',
  '공부 안 한 대가는 시험장에서 한꺼번에 치러.',
  // you, specifically
  '주변에 "공부 중"이라고 했지? 거짓말쟁이.',
  '할 수 있다며? 증명해 봐. 못 하잖아.',
  '포기해도 아무도 안 말려. 그게 더 무섭지 않아?',
  '네 경쟁자는 지금 안 쉬어.',
  '1년 뒤에도 넌 똑같은 자리일걸.',
  '결심은 매일 하지. 실천은 언제 해?',
  '변명은 벌써 준비해 뒀지?',
  '시작이 반이라며. 넌 아직 0이야.',
  // mockery
  '또 폰 들었네. 손이 먼저 기억하는구나.',
  '네 의지력은 알림 하나보다 약해.',
  '오늘도 "내일부터"야? 그 내일은 언제 와?',
  '스크롤 내리는 손가락만 부지런하네.',
  '책상 앞에 앉는 게 시험보다 어렵지?',
  '계획 세우는 게 취미야? 실행은 안 하고.',
  '지금 쉬는 거 아니야. 도망치는 거야.',
  '넌 시험이 무서운 게 아니라 노력이 귀찮은 거야.',
  '이러다 또 시험 전날 밤새겠네. 익숙하지?',
  '오늘 공부 시간, 누구한테 자랑할 수 있어?',
  '열정은 접수하던 날에만 있었지.',
  '지금 보는 그 영상, 시험엔 안 나와.',
  '게으름도 재능이라면 넌 천재야.',
  '너 같은 응시자 덕분에 합격률이 유지되는 거야.',
  '포기도 습관이야. 넌 벌써 프로고.',
  '나한테 지는 애가 시험은 이기겠어?',
  '네 HP 깎이는 소리, 듣기 좋다.',
  '침대, 폰, 그리고 나. 셋이서 널 이기는 중이야.',
  '이 순간에도 합격 확률이 떨어지는 중이야.',
  '한숨 쉴 시간에 한 줄이라도 읽어.',
];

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
      lines.push('오늘은 실패 확정. 아침 9시에 네 HP 가져간다.', '이제 와서 해도 늦었어. 내 승리야.');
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
  if (c.raidDaysLeft !== null) {
    const d = c.raidDaysLeft;
    if (d <= 7) lines.push(`D-${d}. 일주일도 안 남았어. 기적은 없어.`);
    else if (d <= 30) lines.push(`D-${d}. 남은 날보다 남은 범위가 더 많지?`, `시험까지 ${d}일. 하루에 한 번씩 기회를 버리는 중이야.`);
    else lines.push(`시험까지 ${d}일? 그 "아직 멀었다"가 널 떨어뜨려.`);
  }
  if (c.raidEnraged) lines.push('진도 늦은 거 다 보여. 시험장에서 보자.', '이 진도로는 시험 범위 절반도 못 봐.');
  if (c.hour >= 22 || c.hour < 4) lines.push(`벌써 ${c.hour}시. 오늘도 이렇게 끝나네.`);
  else if (c.hour >= 4 && c.hour < 10) lines.push('아침부터 누워 있을 거야? 합격자는 벌써 책상 앞이야.');
  return lines;
}

/** Everything the resting boss may say right now; data-based lines are weighted double. */
export function idleTaunts(c: TauntContext): string[] {
  const own = contextLines(c);
  return [...IDLE_LINES, ...own, ...own];
}

/** What the boss says while you hit it, by how much HP it has left: sneering, then rattled, then begging. */
const HURT_LINES: Readonly<Record<'strong' | 'shaken' | 'desperate', readonly string[]>> = {
  strong: [
    '겨우 그거야? 합격은 한참 멀었어.',
    '금방 지칠걸?',
    '폰 알림 왔다~ 안 봐?',
    '집중하는 척 그만해. 다 보여.',
    '그 문제 3분째 보고 있지? 모르는 거 맞잖아.',
    '이 정도 공격으로 날 쓰러뜨리겠다고? 웃기네.',
    '어차피 오늘 본 거 내일이면 까먹어.',
    '눈은 책에, 머리는 딴 데. 다 들켰어.',
    '방금 하품했지? 벌써 한계야?',
    '이 페이스면 시험 끝나고 나서야 날 잡겠다.',
    '유튜브에 더 쉬운 설명 있을걸? 찾아보러 가.',
    '공부하는 시간보다 시계 보는 시간이 더 길어.',
    '한 대 칠 때마다 너도 지치는 거 알아?',
  ],
  shaken: [
    '윽… 제법인데?',
    '잠깐! 조금만 쉬었다 해!',
    '이, 이럴 리가…',
    '어, 어쩌다 맞은 거야. 실력 아니야.',
    '물 한 잔만 마시고 와. 딱 5분만.',
    '이 정도 했으면 오늘은 충분하지 않아?',
    '너무 무리하면 내일 못 해. 그러니까 그만해.',
    '단톡방에 메시지 쌓였을걸? 궁금하지?',
    '잠깐, 휴전하자. 10분만.',
    '끈질기네… 그래 봤자 시험은 못 붙어.',
    '아까 그 문제 틀렸지? 그거 시험에 나온다.',
    '네가 이렇게 오래 앉아 있을 리가 없는데…',
    '침대가 널 부르고 있어. 들리지?',
  ],
  desperate: [
    '안 돼… 여기서 끝낼 순 없어!',
    '폰 한 번만 보고 와…!',
    '제발… 내일 해…!',
    '그만! 오늘 할 만큼 했잖아!',
    '쇼츠 하나만… 딱 하나만 보고 와!',
    '이렇게 열심히 하면 반칙이지!',
    '내일의 네가 대신 해 줄 거야… 제발…',
    '이번 한 번만 봐줘… 응?',
    '여기까지 온 것도 대단해. 이제 쉬어도 돼.',
    '너, 원래 이런 애 아니었잖아…!',
    '조금만 쉬면 더 잘될 거야. 진짜야…!',
    '떨어질 사람이 왜 이렇게 열심이야…!',
    '마지막 한 대는 내일 때려… 부탁이야…',
  ],
};

export function hurtLines(hpRatio: number): readonly string[] {
  if (hpRatio > 0.6) return HURT_LINES.strong;
  if (hpRatio > 0.25) return HURT_LINES.shaken;
  return HURT_LINES.desperate;
}
