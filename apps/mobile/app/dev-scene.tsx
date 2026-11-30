import { Redirect, Stack } from 'expo-router';
import { ScenePlayground } from '@/features/dev/ScenePlayground';

/** Dev-only effects stage (no server calls). Production builds send it home. */
export default function DevSceneScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: '연출 미리보기 (개발용)' }} />
      <ScenePlayground />
    </>
  );
}
