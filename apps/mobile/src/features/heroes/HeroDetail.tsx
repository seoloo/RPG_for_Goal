import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BALANCE, type HeroId } from '@rpg/core';
import type { Hero } from '@rpg/api';
import { useLook } from '@/features/character/looks';
import { formatDay } from '@/lib/format';
import { HERO_INFO } from './heroInfo';
import { LookPicker } from './LookPicker';
import type { HeroBookState } from './useHeroes';

/** The picked hero below the grid: who it is, its numbers and what can be done with it. */
export function HeroDetail({
  id,
  book,
  busy,
  onChoose,
  onUnlock,
}: {
  id: HeroId;
  book: HeroBookState;
  busy: boolean;
  onChoose: (id: string) => void;
  onUnlock: (id: string) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const { roster, picksLeft, nextUnlockAt } = book;
  const info = HERO_INFO[id];
  const hero: Hero | undefined = roster.heroes.find((h) => h.id === id);
  const current = roster.current === id;
  const next = roster.next === id;
  // the look it wears now (a locked hero: its first look)
  const look = useLook(id, hero?.level ?? 1);

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Image source={look.image} style={[styles.image, hero ? null : styles.locked]} resizeMode="contain" />
        <View style={styles.who}>
          <Text style={styles.name}>{info.name}</Text>
          {hero ? <Text style={styles.title}>{look.name}</Text> : null}
          <Text style={styles.blurb}>{info.blurb}</Text>
          {hero ? (
            <Text style={styles.stats}>
              Lv.{hero.level} · HP {hero.hp}/{hero.maxHp} · XP {hero.xpTotal.toLocaleString()}
            </Text>
          ) : (
            <Text style={styles.stats}>Lv.1 · HP {BALANCE.baseMaxHp}에서 시작</Text>
          )}
        </View>
      </View>

      {roster.current === null ? (
        <Action label="이 캐릭터로 시작" disabled={busy} onPress={() => onChoose(id)} />
      ) : current ? (
        <>
          <Text style={styles.state}>
            플레이 중{roster.next ? ` · ${formatDay(roster.nextFrom ?? '')}에 교체 예정` : ''}
          </Text>
          {roster.next ? <Action label="교체 취소, 계속 플레이" disabled={busy} onPress={() => onChoose(id)} /> : null}
          {hero ? <LookPicker heroId={id} level={hero.level} /> : null}
        </>
      ) : next ? (
        <>
          <Text style={styles.state}>{formatDay(roster.nextFrom ?? '')}부터 이 캐릭터로 플레이해요.</Text>
          <Action label="교체 취소" disabled={busy} onPress={() => onChoose(roster.current ?? id)} />
        </>
      ) : hero ? (
        <>
          <Action label="내일부터 이 캐릭터로" disabled={busy} onPress={() => onChoose(id)} />
          <Text style={styles.note}>
            오늘의 공부 결과와 벌점은 지금 캐릭터가 받고, 다음 게임 날부터 바뀌어요. 지금 캐릭터의 레벨과 HP는 그대로
            남아요.
          </Text>
        </>
      ) : picksLeft > 0 ? (
        confirm ? (
          <>
            <Text style={styles.state}>
              {info.name}을(를) 열까요? 지금 열 수 있는 자리는 {picksLeft}개예요.
            </Text>
            <View style={styles.row}>
              <Action
                label="열기"
                disabled={busy}
                onPress={() => {
                  setConfirm(false);
                  onUnlock(id);
                }}
              />
              <Action label="취소" disabled={busy} quiet onPress={() => setConfirm(false)} />
            </View>
          </>
        ) : (
          <Action label="이 캐릭터 열기" disabled={busy} onPress={() => setConfirm(true)} />
        )
      ) : (
        <Text style={styles.state}>
          {nextUnlockAt ? `모든 캐릭터의 레벨 합이 ${nextUnlockAt}이 되면 하나 더 열 수 있어요.` : '잠김'}
        </Text>
      )}
    </View>
  );
}

function Action({
  label,
  disabled,
  quiet,
  onPress,
}: {
  label: string;
  disabled: boolean;
  quiet?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, quiet ? styles.actionQuiet : null, disabled ? styles.disabled : null]}
    >
      <Text style={[styles.actionText, quiet ? styles.actionTextQuiet : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: '#a8875a' },
  head: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  image: { width: 96, height: 96 },
  locked: { opacity: 0.45 },
  who: { flex: 1, gap: 4 },
  name: { fontSize: 17, fontWeight: '800' },
  title: { fontSize: 13, fontWeight: '700', color: '#a8875a' },
  blurb: { fontSize: 13, opacity: 0.75 },
  stats: { fontSize: 13, fontWeight: '700' },
  state: { fontSize: 13, fontWeight: '600' },
  note: { fontSize: 12, opacity: 0.7 },
  row: { flexDirection: 'row', gap: 8 },
  action: { alignSelf: 'flex-start', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#a8875a' },
  actionQuiet: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#a8875a' },
  actionText: { fontWeight: '800', color: '#1c140d' },
  actionTextQuiet: { color: '#a8875a' },
  disabled: { opacity: 0.5 },
});
