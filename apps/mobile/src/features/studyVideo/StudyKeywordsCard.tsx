import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { normalizeStudyKeyword, studyKeywordProblem, type StudyKeywordProblem } from '@rpg/core';
import { formatDay, formatMinutes } from '@/lib/format';
import { KEYWORD_SUGGESTIONS } from './suggestions';
import { useStudyKeywords } from './useStudyKeywords';

const PROBLEM_TEXT: Readonly<Record<StudyKeywordProblem, string>> = {
  too_short: '너무 짧아요. 영어 약자는 3글자 이상, 한글은 2글자 이상이어야 해요.',
  too_long: '30자 이하로 적어 주세요.',
  too_broad: '너무 넓은 단어라 쓸 수 없어요(주식 방송·뉴스까지 통과돼요). 더 구체적으로 적어 주세요.',
};

/**
 * Study keywords: on the PC, a YouTube video whose title holds one is study,
 * not a distraction (up to the daily cap). Adding applies from tomorrow so a
 * keyword cannot be made up for the video you want to watch right now.
 */
export function StudyKeywordsCard() {
  const { data, busy, error, add, remove } = useStudyKeywords();
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  if (!data) {
    return error ? (
      <View style={styles.card}>
        <Text style={styles.title}>유튜브 공부 키워드</Text>
        <Text style={styles.error}>{error}</Text>
      </View>
    ) : null;
  }

  const listed = new Set(data.keywords.map((k) => k.keyword));
  const full = data.keywords.length >= data.max;
  const typed = normalizeStudyKeyword(input);
  const problem = typed ? studyKeywordProblem(typed) : null;
  const canAdd = !!typed && !problem && !listed.has(typed) && !full && !busy;

  const submit = async () => {
    if (await add(typed)) setInput('');
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>유튜브 공부 키워드 (PC)</Text>
      <Text style={styles.muted}>
        PC에서 유튜브 영상 제목에 키워드가 있으면 딴짓이 아니라 공부 영상으로 봅니다. 공부 세션 중에도 닫히지 않고 HP도
        깎이지 않아요. 하루 {formatMinutes(data.capMinutes)}까지이고, 넘으면 다시 딴짓입니다. iPhone 유튜브는 제목을 알 수
        없어 계속 딴짓이에요.
      </Text>
      <Text style={styles.status}>
        오늘 공부 영상 {formatMinutes(data.usedMinutes)} / {formatMinutes(data.capMinutes)}
      </Text>

      {data.keywords.length === 0 ? <Text style={styles.muted}>아직 키워드가 없어요.</Text> : null}
      <View style={styles.chips}>
        {data.keywords.map((k) => (
          <View key={k.keyword} style={[styles.chip, !k.active && styles.chipPending]}>
            <Text style={styles.chipText}>
              {k.keyword}
              {k.active ? '' : ` · ${formatDay(k.addedOn)}부터`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${k.keyword} 지우기`}
              disabled={busy}
              onPress={() => void remove(k.keyword)}
              hitSlop={8}
            >
              <Text style={styles.remove}>✕</Text>
            </Pressable>
          </View>
        ))}
      </View>

      <View style={styles.row}>
        <TextInput
          style={styles.input}
          placeholder="예: 신용평가, ADsP"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => void (canAdd && submit())}
          autoCapitalize="none"
        />
        <Pressable
          accessibilityRole="button"
          disabled={!canAdd}
          onPress={() => void submit()}
          style={[styles.button, !canAdd && styles.disabled]}
        >
          <Text style={styles.buttonText}>추가</Text>
        </Pressable>
      </View>
      {problem ? <Text style={styles.warn}>{PROBLEM_TEXT[problem]}</Text> : null}
      {full ? <Text style={styles.warn}>키워드는 {data.max}개까지예요. 하나를 지운 뒤 추가해 주세요.</Text> : null}
      <Text style={styles.muted}>추가한 키워드는 내일부터, 지운 키워드는 바로 적용됩니다.</Text>

      <Pressable accessibilityRole="button" onPress={() => setShowSuggestions((v) => !v)}>
        <Text style={styles.link}>{showSuggestions ? '추천 키워드 접기' : '추천 키워드 보기 (금융권 DA·DE)'}</Text>
      </Pressable>
      {showSuggestions
        ? KEYWORD_SUGGESTIONS.map((g) => (
            <View key={g.group} style={styles.group}>
              <Text style={styles.groupTitle}>{g.group}</Text>
              <View style={styles.chips}>
                {g.words
                  .filter((w) => !listed.has(normalizeStudyKeyword(w)))
                  .map((w) => (
                    <Pressable
                      key={w}
                      accessibilityRole="button"
                      disabled={busy || full}
                      onPress={() => void add(w)}
                      style={[styles.suggestion, (busy || full) && styles.disabled]}
                    >
                      <Text>+ {w}</Text>
                    </Pressable>
                  ))}
              </View>
            </View>
          ))
        : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#8884', gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
  muted: { opacity: 0.7, fontSize: 13 },
  status: { fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#1f443b',
  },
  chipPending: { backgroundColor: '#6b7280' },
  chipText: { color: '#fff', fontWeight: '600' },
  remove: { color: '#fff', opacity: 0.8 },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
  button: { justifyContent: 'center', paddingHorizontal: 16, borderRadius: 8, backgroundColor: '#1f443b' },
  buttonText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.45 },
  warn: { color: '#c44', fontWeight: '600', fontSize: 13 },
  link: { color: '#2563eb', fontWeight: '600' },
  group: { gap: 6 },
  groupTitle: { fontWeight: '700', fontSize: 13 },
  suggestion: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: '#8886' },
  error: { color: '#d33' },
});
