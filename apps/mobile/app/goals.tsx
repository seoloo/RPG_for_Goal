import { Redirect } from 'expo-router';

/** Goals moved into the 목표 tab (goals, their bosses, pause and plans in one place). */
export default function GoalsScreen() {
  return <Redirect href="/boss" />;
}
