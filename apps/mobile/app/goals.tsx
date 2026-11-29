import { useState } from 'react';
import { Button, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { commitmentXp, settleGoalDay, targetOptions } from '@rpg/core';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';

export default function GoalsScreen() {
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(60);
  const [message, setMessage] = useState<string | null>(null);

  const failPreview = settleGoalDay({ targetMinutes: target, studiedMinutes: 0, streak: 0 }).hpDelta;

  const save = async () => {
    try {
      const goal = await api.goals.create({ title: title.trim(), kind: 'certification' });
      const from = await api.goals.setDailyTarget(goal.id, target);
      setMessage(`저장됨. ${from}부터 하루 ${target}분이 적용됩니다.`);
    } catch (e) {
      setMessage(errorText('목표를 저장하지 못했습니다.', e));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.root}>
      <TextInput style={styles.input} placeholder="예: 정보처리기사" value={title} onChangeText={setTitle} />
      <Text style={styles.label}>하루 목표 (30분 단위)</Text>
      <View style={styles.row}>
        {targetOptions().slice(0, 12).map((m) => (
          <Button key={m} title={`${m}`} color={m === target ? '#2a7' : undefined} onPress={() => setTarget(m)} />
        ))}
      </View>
      <Text>성공 시 +{commitmentXp(target, 0)} XP · 전부 실패 시 {failPreview} HP</Text>
      <Text style={styles.note}>오늘의 목표는 한번 정하면 바꿀 수 없고, 변경은 내일부터 적용됩니다.</Text>
      <Button title="저장" disabled={!title.trim()} onPress={() => void save()} />
      {message ? <Text>{message}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 20, gap: 12 },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12 },
  label: { fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { opacity: 0.7 },
});
