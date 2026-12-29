import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, IconName } from '../../components/ui';
import { color } from '../../theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'My Records', icon: 'stats-chart' },
  { name: 'fitness', title: 'Fitness', icon: 'walk' },
  { name: 'learning', title: 'Learning', icon: 'book' },
  { name: 'files', title: 'Files', icon: 'folder' },
  { name: 'planner', title: 'Planner', icon: 'calendar' },
];

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.brand,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: { backgroundColor: color.card, borderTopColor: color.line, height: 62 + bottom, paddingTop: 4, paddingBottom: bottom + 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused, color: tint }) => <Icon name={focused ? t.icon : (`${t.icon}-outline` as IconName)} size={23} tint={String(tint)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
