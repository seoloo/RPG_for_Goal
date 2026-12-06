import { useCallback, useEffect, useState } from 'react';
import { BALANCE } from '@rpg/core';
import { errorCode, errorText, type Detox } from '@rpg/api';
import { api } from '../lib/api';
import { refreshBlockingNow } from '../services/distraction-blocker';

const REFRESH_MS = 60_000;
const STEP = BALANCE.detoxStepMinutes;
const MAX = BALANCE.detoxMaxMinutes;
const timeFmt = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit' });

function minutes(m: number): string {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}분`;
  return r === 0 ? `${h}시간` : `${h}시간 ${r}분`;
}

function failText(what: string, e: unknown): string {
  const code = errorCode(e);
  if (code === '55000') return '이미 디톡스가 진행 중이거나 끝났습니다.';
  if (code === '22023') return '디톡스는 합쳐서 최대 24시간까지만 걸 수 있어요.';
  return errorText(what, e);
}

/**
 * Digital detox from the PC (docs/GAME_DESIGN.md "디지털 디톡스"). Start and
 * extend only: there is no end button on purpose. Same server rules as the phone.
 */
export function DetoxPanel() {
  const [detox, setDetox] = useState<Detox | null>(null);
  const [length, setLength] = useState(120);
  const [confirming, setConfirming] = useState<{ kind: 'start' | 'extend'; minutes: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      setDetox(await api.detox.current());
      setNow(Date.now());
      setError(null);
    } catch (e) {
      setError(errorText('디톡스 상태를 불러오지 못했습니다.', e));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const run = async (c: { kind: 'start' | 'extend'; minutes: number }) => {
    setBusy(true);
    try {
      setDetox(c.kind === 'start' ? await api.detox.start(c.minutes) : await api.detox.extend(c.minutes));
      setNow(Date.now());
      setError(null);
      refreshBlockingNow();
    } catch (e) {
      setError(failText(c.kind === 'start' ? '디톡스를 시작하지 못했습니다.' : '디톡스를 연장하지 못했습니다.', e));
      await refresh();
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  const running = detox !== null && new Date(detox.endsAt).getTime() > now;
  const box = { display: 'grid', gap: 8, padding: 12, border: '1px solid #8884', borderRadius: 10, marginTop: 12 } as const;

  if (running) {
    const endsAt = new Date(detox.endsAt).getTime();
    const room = MAX - Math.round((endsAt - new Date(detox.startedAt).getTime()) / 60000);
    return (
      <section style={{ ...box, borderColor: '#2f6f5e', borderWidth: 2 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>📵 디지털 디톡스 중</h2>
        <p style={{ margin: 0 }}>
          <b>{timeFmt.format(new Date(endsAt))}까지</b> · 약 {minutes(Math.max(1, Math.ceil((endsAt - now) / 60000)))} 남음
          {detox.hpLost > 0 ? ` · 이번 디톡스에서 HP -${detox.hpLost}` : ''}
        </p>
        <p style={{ margin: 0, opacity: 0.7, fontSize: 13 }}>중간에 끌 수 없어요. 딴짓 창은 5초 뒤 내려갑니다.</p>
        {confirming ? (
          <Confirm text={`${minutes(confirming.minutes)} 늘립니다. 늘린 시간도 줄일 수 없어요.`} busy={busy}
            onYes={() => void run(confirming)} onNo={() => setConfirming(null)} />
        ) : room >= STEP ? (
          <div style={{ display: 'flex', gap: 8 }}>
            {[30, 60, 120].filter((m) => m <= room).map((m) => (
              <button key={m} disabled={busy} onClick={() => setConfirming({ kind: 'extend', minutes: m })}>
                +{minutes(m)}
              </button>
            ))}
          </div>
        ) : null}
        {error ? <p style={{ color: '#d33', margin: 0 }}>{error}</p> : null}
      </section>
    );
  }

  return (
    <section style={box}>
      <h2 style={{ margin: 0, fontSize: 18 }}>📵 디지털 디톡스</h2>
      <p style={{ margin: 0, opacity: 0.7, fontSize: 13 }}>
        목표 없이 정한 시간 동안 딴짓을 끊습니다. 딴짓 앱은 1분에 -{BALANCE.detoxDamagePerMinute} HP(자유 시간에도),
        딴짓 창은 차단, 공부 영상도 일반 유튜브로 봅니다. 보상은 없고 시작하면 끌 수 없어요.
      </p>
      {confirming ? (
        <Confirm text={`지금부터 ${minutes(confirming.minutes)} 동안입니다. 시작하면 끄거나 줄일 수 없어요.`} busy={busy}
          onYes={() => void run(confirming)} onNo={() => setConfirming(null)} />
      ) : (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button disabled={length <= STEP} onClick={() => setLength((m) => Math.max(STEP, m - STEP))}>−</button>
          <b style={{ minWidth: 90, textAlign: 'center' }}>{minutes(length)}</b>
          <button disabled={length >= MAX} onClick={() => setLength((m) => Math.min(MAX, m + STEP))}>+</button>
          <button disabled={busy} onClick={() => setConfirming({ kind: 'start', minutes: length })}>디톡스 시작</button>
        </div>
      )}
      {error ? <p style={{ color: '#d33', margin: 0 }}>{error}</p> : null}
    </section>
  );
}

function Confirm(props: { text: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <p style={{ margin: 0, color: '#c44', fontWeight: 600 }}>{props.text}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button disabled={props.busy} onClick={props.onYes}>확인</button>
        <button onClick={props.onNo}>취소</button>
      </div>
    </div>
  );
}
