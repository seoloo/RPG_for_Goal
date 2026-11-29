import { useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
import { copyText } from '@/platform/clipboard';

interface Props {
  label: string;
  value: string;
}

/** A labelled, selectable value with a copy button. */
export function CopyField({ label, value }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => setState((await copyText(value)) ? 'copied' : 'failed');

  return (
    <View style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      <Text selectable style={styles.value}>
        {value}
      </Text>
      <Button title={state === 'copied' ? '복사됨' : '복사'} onPress={() => void copy()} />
      {state === 'failed' ? <Text style={styles.warn}>복사하지 못했습니다. 위 값을 길게 눌러 직접 복사하세요.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  label: { fontWeight: '600' },
  value: { fontFamily: 'monospace', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#8884' },
  warn: { color: '#d33' },
});
