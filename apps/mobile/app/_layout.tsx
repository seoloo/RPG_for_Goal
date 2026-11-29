import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { api } from '@/lib/api';

export default function RootLayout() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    void api.auth.isSignedIn().then(setSignedIn);
    return api.auth.onChange(setSignedIn);
  }, []);

  if (signedIn === null) return null;

  // Guarded screens are never mounted while their guard is false, so the home
  // screen cannot fire requests before there is a session.
  return (
    <>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="index" options={{ title: '오늘의 퀘스트' }} />
          <Stack.Screen name="goals" options={{ title: '목표' }} />
          <Stack.Screen name="shortcuts" options={{ title: '단축어 설정' }} />
          <Stack.Screen name="collection" options={{ title: '수집 도감' }} />
          <Stack.Screen name="character" options={{ title: '캐릭터' }} />
          <Stack.Screen name="report" options={{ title: '주간 리포트' }} />
          <Stack.Screen name="boss" options={{ title: '보스전' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ title: '로그인', headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
