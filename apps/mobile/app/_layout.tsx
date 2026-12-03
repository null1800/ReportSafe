import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { useThemeColors } from '../src/lib/useThemeColors';
import { queryClient } from '../src/lib/queryClient';
import { ReportProvider } from '../src/context/ReportContext';

// Keep the splash screen visible until fonts load
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const colors = useThemeColors();
  const [loaded] = useFonts({
    Ionicons: Ionicons.font['ionicons'],
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ReportProvider>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.brandPrimary },
            headerTintColor: colors.textInverse,
            headerTitleStyle: { fontWeight: '600' },
            contentStyle: { backgroundColor: colors.bgDefault },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="gallery"
            options={{ title: 'Component Gallery', headerShown: false }}
          />
          <Stack.Screen
            name="report/index"
            options={{ title: 'Make a report', headerShown: false }}
          />
          <Stack.Screen
            name="report/category"
            options={{ title: 'Choose a category', headerShown: false }}
          />
          <Stack.Screen
            name="report/details"
            options={{ title: 'Describe the issue' }}
          />
          <Stack.Screen
            name="report/location"
            options={{ title: 'Location privacy', headerShown: false }}
          />
          <Stack.Screen
            name="report/review"
            options={{ title: 'Review your report' }}
          />
          <Stack.Screen
            name="report/receipt"
            options={{ title: 'Your report reference', headerBackVisible: false }}
          />
          <Stack.Screen
            name="status/index"
            options={{ title: 'Check status' }}
          />
          <Stack.Screen
            name="status/[reference]"
            options={{ title: 'Report status' }}
          />
        </Stack>
      </ReportProvider>
    </QueryClientProvider>
  );
}
