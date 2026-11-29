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
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="goals" options={{ title: '목표' }} />
          <Stack.Screen name="shortcuts" options={{ title: '단축어 설정' }} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ title: '로그인', headerShown: false }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
