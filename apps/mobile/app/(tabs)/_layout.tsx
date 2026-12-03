import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { colors, fontSize, fontWeight } from '@reportsafe/ui-tokens';
import { useThemeColors } from '../../src/lib/useThemeColors';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Outline when idle, filled when focused, so the active tab is not colour-only. */
function tabIcon(idle: IconName, active: IconName) {
  return function TabBarIcon({ color, size, focused }: { color: ColorValue | null; size: number; focused: boolean }) {
    const iconColor = typeof color === 'string' ? color : colors.brandPrimary;
    return <Ionicons name={focused ? active : idle} size={size} color={iconColor} />;
  };
}

export default function TabLayout() {
  const colors = useThemeColors();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: fontSize.xs,
          fontWeight: fontWeight.medium,
        },
        tabBarStyle: {
          backgroundColor: colors.surfaceDefault,
          borderTopColor: colors.borderDefault,
        },
        headerStyle: { backgroundColor: colors.surfaceDefault },
        headerTintColor: colors.textPrimary,
        headerTitleStyle: { fontWeight: fontWeight.semibold },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
          tabBarIcon: tabIcon('home-outline', 'home'),
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarLabel: 'Alerts',
          tabBarIcon: tabIcon('notifications-outline', 'notifications'),
        }}
      />
      <Tabs.Screen
        name="status"
        options={{
          title: 'My report',
          tabBarLabel: 'My report',
          tabBarIcon: tabIcon('document-text-outline', 'document-text'),
        }}
      />
    </Tabs>
  );
}
