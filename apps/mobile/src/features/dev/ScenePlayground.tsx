import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CharacterState } from '@rpg/core';
import type { BossStatus } from '@rpg/api';
import { BattleScene } from '@/features/scene/BattleScene';
import { sceneSetup } from '@/features/scene/sceneTarget';

const FAKE_BOSS: BossStatus = {
  goalId: 'dev',
  title: '정보처리기사',
  status: 'active',
  startedOn: '2026-11-01',
  deadline: '2026-12-20',
  totalMinutes: 100 * 60,
  damageMinutes: 37 * 60,
  daysLeft: 20,
  enraged: false,
  rewardXp: 1300,
  rewardCollectible: null,
  pending: null,
};

function Btn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.btn} onPress={onPress}>
      <Text style={styles.btnText}>{label}</Text>
    </Pressable>
  );
}

/**
 * Dev-only stage for the home scene: fake numbers, no server calls, so the
 * effects can be watched without starting a real (scored) study session.
 */
export function ScenePlayground() {
  const [character, setCharacter] = useState<CharacterState>({
    level: 6,
    xpTotal: 1500,
    hp: 80,
    maxHp: 130,
    streak: 3,
    deaths: 0,
  });
  const [fighting, setFighting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [boss, setBoss] = useState<'none' | 'calm' | 'enraged'>('none');

  const bosses = boss === 'none' ? [] : [{ ...FAKE_BOSS, enraged: boss === 'enraged', damageMinutes: FAKE_BOSS.damageMinutes + Math.floor(seconds / 60) }];
  const scene = sceneSetup(bosses, fighting, Math.floor(seconds / 60));
  const hp = (d: number) => setCharacter((c) => ({ ...c, hp: Math.max(0, Math.min(c.maxHp, c.hp + d)) }));

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <BattleScene
        character={character}
        background={scene.background}
        target={scene.target}
        fighting={fighting}
        creditedSeconds={seconds}
        kills={scene.kills}
      />
      <Text style={styles.info}>
        {fighting ? '공부 중' : '쉬는 중'} · {Math.floor(seconds / 60)}분 · HP {character.hp}/{character.maxHp} · Lv.
        {character.level}
      </Text>
      <View style={styles.row}>
        <Btn label={fighting ? '세션 끝' : '세션 시작'} onPress={() => setFighting((f) => !f)} />
        <Btn label="+1분" onPress={() => setSeconds((s) => s + 60)} />
        <Btn label="+29분" onPress={() => setSeconds((s) => s + 29 * 60)} />
        <Btn label="HP -12" onPress={() => hp(-12)} />
        <Btn label="HP +10" onPress={() => hp(10)} />
        <Btn label={`보스: ${boss}`} onPress={() => setBoss((b) => (b === 'none' ? 'calm' : b === 'calm' ? 'enraged' : 'none'))} />
        <Btn label="Lv +4" onPress={() => setCharacter((c) => ({ ...c, level: c.level + 4 }))} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 12 },
  info: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#2b2140' },
  btnText: { color: '#fff', fontWeight: '700' },
});
