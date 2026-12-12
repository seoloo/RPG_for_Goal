import { Tabs } from 'expo-router';
import { TabIcon, TAB_THEME } from '@/features/nav/TabIcon';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={TAB_THEME}>
      <Tabs.Screen
        name="index"
        options={{
          title: '오늘의 전투',
          tabBarLabel: '전투',
          headerShown: false,
          tabBarIcon: (p) => <TabIcon name="home" {...p} />,
        }}
      />
      <Tabs.Screen
        name="boss"
        options={{ title: '목표 · 보스', tabBarLabel: '목표', tabBarIcon: (p) => <TabIcon name="boss" {...p} /> }}
      />
      <Tabs.Screen
        name="character"
        options={{ title: '캐릭터', tabBarIcon: (p) => <TabIcon name="character" {...p} /> }}
      />
      <Tabs.Screen
        name="collection"
        options={{ title: '도감 · 기록', tabBarLabel: '도감', tabBarIcon: (p) => <TabIcon name="collection" {...p} /> }}
      />
      <Tabs.Screen
        name="report"
        options={{ title: '주간 일지', tabBarLabel: '일지', tabBarIcon: (p) => <TabIcon name="report" {...p} /> }}
      />
    </Tabs>
  );
}
