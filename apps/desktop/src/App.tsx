import { useEffect, useState } from 'react';
import { enable } from '@tauri-apps/plugin-autostart';
import { levelProgress, type CharacterState } from '@rpg/core';
import { errorCode, errorText } from '@rpg/api';
import { api } from './lib/api';
import { ensureDeviceId, startPresence } from './services/device';
import { startActivitySync } from './services/activity-sync';
import { startAdultFilterCheck } from './services/adult-filter';
import { startDistractionBlocker } from './services/distraction-blocker';
import { StudyPanel } from './session/StudyPanel';
import { DetoxPanel } from './detox/DetoxPanel';
import { startQuotaReminder } from './services/quota-reminder';

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void api.auth.isSignedIn().then(setSignedIn);
    return api.auth.onChange(setSignedIn);
  }, []);

  if (signedIn === null) return null;
  return signedIn ? <Agent /> : <Login />;
}

function Agent() {
  const [character, setCharacter] = useState<CharacterState | null>(null);
  const [status, setStatus] = useState('starting');
  const [deviceId, setDeviceId] = useState<string | null>(null);
  // Only the error code is shown: raw server messages stay out of the UI.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adultFilter, setAdultFilter] = useState<boolean | null>(null);

  useEffect(() => {
    let stopPresence = () => {};
    let stopSync = () => {};
    let stopBlocker = () => {};
    void (async () => {
      // Start with Windows so tracking cannot be "forgotten". Always re-register:
      // it points the startup entry at this exe, replacing one left by an older build.
      await enable();
      const deviceId = await ensureDeviceId();
      setDeviceId(deviceId);
      stopPresence = await startPresence(deviceId);
      stopSync = await startActivitySync(deviceId);
      stopBlocker = await startDistractionBlocker();
      setStatus('watching');
    })().catch((e: unknown) => setStatus(`error (${errorCode(e)})`));

    const refresh = () =>
      void api.character
        .get()
        .then((c) => {
          setCharacter(c);
          setLoadError(null);
        })
        .catch((e: unknown) => setLoadError(errorCode(e)));
    refresh();
    const timer = setInterval(refresh, 60_000);
    const stopReminder = startQuotaReminder();
    const stopFilterCheck = startAdultFilterCheck(setAdultFilter);
    return () => {
      clearInterval(timer);
      stopReminder();
      stopFilterCheck();
      stopPresence();
      stopSync();
      stopBlocker();
    };
  }, []);

  const p = character ? levelProgress(character.xpTotal) : null;
  return (
    <main style={{ fontFamily: 'system-ui', padding: 20 }}>
      <h1>RPG for Goal</h1>
      <p>감시 상태: {status}</p>
      {character && p ? (
        <section>
          <h2>Lv.{character.level}</h2>
          <p>HP {character.hp} / {character.maxHp}</p>
          <p>XP {p.xpIntoLevel} / {p.xpForLevel}</p>
          <p>연속 {character.streak}일</p>
        </section>
      ) : null}
      {loadError ? <p style={{ color: '#d33' }}>캐릭터 정보를 불러오지 못했습니다. (오류 코드: {loadError})</p> : null}
      <StudyPanel deviceId={deviceId} />
      <DetoxPanel />
      {adultFilter === false ? (
        <p style={{ color: '#d33', fontWeight: 600 }}>
          성인 사이트 차단(DNS)이 꺼져 있습니다. 이 앱이 꺼져 있을 때도 막으려면 apps/desktop/scripts/block-sites.ps1을
          관리자 권한으로 실행하세요.
        </p>
      ) : null}
      {adultFilter === true ? <p style={{ opacity: 0.7 }}>성인 사이트 차단: 켜짐 (이 앱이 꺼져 있어도 열리지 않음)</p> : null}
      <p style={{ opacity: 0.7, fontSize: 13 }}>
        딴짓 목록에 있는 앱만 이름이 서버로 갑니다. 나머지 프로그램은 '기타'로만 기록되고, 창 제목은 이 PC 밖으로 나가지 않습니다.
      </p>
      <p style={{ opacity: 0.7 }}>창을 닫아도 백그라운드에서 계속 감시합니다. 강제 종료하면 HP가 깎입니다.</p>
    </main>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    try {
      if (!sent) {
        await api.auth.sendCode(email.trim());
        setSent(true);
      } else {
        await api.auth.verifyCode(email.trim(), code.trim(), Intl.DateTimeFormat().resolvedOptions().timeZone);
      }
    } catch (e) {
      setError(errorText('요청에 실패했습니다.', e));
    }
  };

  return (
    <main style={{ fontFamily: 'system-ui', padding: 20, display: 'grid', gap: 8 }}>
      <h1>RPG for Goal</h1>
      <input placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      {sent ? <input placeholder="메일로 받은 코드" value={code} onChange={(e) => setCode(e.target.value)} /> : null}
      <button onClick={() => void submit()}>{sent ? '로그인' : '코드 받기'}</button>
      {error ? <p style={{ color: '#d33' }}>{error}</p> : null}
    </main>
  );
}
