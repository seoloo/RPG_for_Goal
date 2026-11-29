import { useEffect, useState } from 'react';
import { enable, isEnabled } from '@tauri-apps/plugin-autostart';
import { levelProgress, type CharacterState } from '@rpg/core';
import { api } from './lib/api';
import { ensureDeviceId, startPresence } from './services/device';
import { startActivitySync } from './services/activity-sync';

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

  useEffect(() => {
    let stopPresence = () => {};
    let stopSync = () => {};
    void (async () => {
      // Start with Windows so tracking cannot be "forgotten".
      if (!(await isEnabled())) await enable();
      const deviceId = await ensureDeviceId();
      stopPresence = startPresence(deviceId);
      stopSync = await startActivitySync(deviceId);
      setStatus('watching');
    })().catch((e: unknown) => setStatus(`error: ${e instanceof Error ? e.message : String(e)}`));

    const refresh = () => void api.character.get().then(setCharacter).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 60_000);
    return () => {
      clearInterval(timer);
      stopPresence();
      stopSync();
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
      setError(e instanceof Error ? e.message : String(e));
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
