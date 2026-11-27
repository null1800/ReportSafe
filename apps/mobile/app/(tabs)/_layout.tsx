import { Tabs } from 'expo-router';
import { colors } from '@reportsafe/ui-tokens';

// Tab bar icons — using Unicode emoji as placeholder until icons library is added
function TabIcon({ emoji }: { emoji: string }) {
  return null; // replaced in F1 with a proper icon component
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.bgDefault,
          borderTopColor: colors.borderDefault,
        },
        headerStyle: { backgroundColor: colors.brandPrimary },
        headerTintColor: colors.textInverse,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarLabel: 'Alerts',
        }}
      />
      <Tabs.Screen
        name="status"
        options={{
          title: 'My report',
          tabBarLabel: 'My report',
        }}
      />
    </Tabs>
  );
}
