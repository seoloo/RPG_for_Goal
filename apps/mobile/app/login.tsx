import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { errorText } from '@rpg/api';
import { api } from '@/lib/api';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<void>) => () =>
    fn().catch((e: unknown) => setError(errorText('요청에 실패했습니다.', e)));

  return (
    <View style={styles.root}>
      <Text style={styles.title}>RPG for Goal</Text>
      <TextInput
        style={styles.input}
        placeholder="email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      {sent ? (
        <>
          <TextInput
            style={styles.input}
            placeholder="메일로 받은 코드"
            keyboardType="number-pad"
            value={code}
            onChangeText={setCode}
          />
          <Button
            title="로그인"
            onPress={run(() =>
              api.auth.verifyCode(
                email.trim(),
                code.trim(),
                Intl.DateTimeFormat().resolvedOptions().timeZone,
              ),
            )}
          />
        </>
      ) : (
        <Button
          title="코드 받기"
          onPress={run(async () => {
            await api.auth.sendCode(email.trim());
            setSent(true);
          })}
        />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  input: { borderWidth: 1, borderColor: '#8884', borderRadius: 8, padding: 12 },
  error: { color: '#d33' },
});
