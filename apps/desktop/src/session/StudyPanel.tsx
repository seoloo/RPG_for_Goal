import { useState } from 'react';
import { useDesktopSession } from './useDesktopSession';

function minutes(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`;
}

/** Start / end a study session from the PC. Same server rules as the phone. */
export function StudyPanel({ deviceId }: { deviceId: string | null }) {
  const { goals, session, error, busy, start, end } = useDesktopSession(deviceId);
  const [picked, setPicked] = useState<string>('');
  const selected = goals.find((g) => g.id === picked)?.id ?? goals[0]?.id;
  const title = (id: string) => goals.find((g) => g.id === id)?.title ?? '목표';

  return (
    <section style={{ display: 'grid', gap: 8, padding: 12, border: '1px solid #8884', borderRadius: 10 }}>
      <h2 style={{ margin: 0, fontSize: 18 }}>공부</h2>
      {!deviceId ? <p>준비 중...</p> : null}

      {session?.ours ? (
        <>
          <p style={{ margin: 0 }}>
            <b>'{title(session.goalId)}' 공부 중</b> · 인정 {minutes(session.creditedSeconds)}
          </p>
          <p style={{ margin: 0, opacity: 0.7, fontSize: 13 }}>
            이 창은 닫아도(숨겨도) 공부 시간이 계속 쌓입니다. 딴짓 창은 5초 뒤 내려갑니다.
          </p>
          <button disabled={busy} onClick={() => void end()}>
            공부 종료
          </button>
        </>
      ) : session ? (
        <p style={{ margin: 0 }}>다른 기기(폰)에서 '{title(session.goalId)}' 공부 중입니다. 종료는 그 기기에서 하세요.</p>
      ) : goals.length === 0 ? (
        <p style={{ margin: 0 }}>목표가 없습니다. 폰 앱의 "목표 관리"에서 먼저 만드세요.</p>
      ) : (
        <>
          {goals.length > 1 ? (
            <select value={selected} onChange={(e) => setPicked(e.target.value)}>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          ) : null}
          <button disabled={busy || !selected} onClick={() => selected && void start(selected)}>
            '{selected ? title(selected) : ''}' 공부 시작
          </button>
        </>
      )}
      {error ? <p style={{ color: '#d33', margin: 0 }}>{error}</p> : null}
    </section>
  );
}
