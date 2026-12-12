import { Redirect, Stack } from 'expo-router';
import { RecordsPlayground } from '@/features/dev/RecordsPlayground';

/** Dev-only preview of the conquest and achievement books (no server calls). */
export default function DevRecordsScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: '기록 미리보기 (개발용)' }} />
      <RecordsPlayground />
    </>
  );
}
