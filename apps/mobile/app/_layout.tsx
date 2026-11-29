import { useEffect, useState } from 'react';
import { Redirect, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { api } from '@/lib/api';

export default function RootLayout() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const segments = useSegments();

  useEffect(() => {
    void api.auth.isSignedIn().then(setSignedIn);
    return api.auth.onChange(setSignedIn);
  }, []);

  if (signedIn === null) return null;
  const onLogin = segments[0] === 'login';

  return (
    <>
      <StatusBar style="auto" />
      {!signedIn && !onLogin ? <Redirect href="/login" /> : null}
      {signedIn && onLogin ? <Redirect href="/" /> : null}
      <Stack>
        <Stack.Screen name="index" options={{ title: '오늘의 퀘스트' }} />
        <Stack.Screen name="goals" options={{ title: '목표' }} />
        <Stack.Screen name="login" options={{ title: '로그인', headerShown: false }} />
      </Stack>
    </>
  );
}
