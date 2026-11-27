import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@reportsafe/ui-tokens';
import { queryClient } from '../src/lib/queryClient';
import { ReportProvider } from '../src/context/ReportContext';

// Keep the splash screen visible until fonts load
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded] = useFonts({
    // Add custom fonts here if needed. For now the system font is used.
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
        <StatusBar style="light" backgroundColor={colors.brandPrimary} />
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
            options={{ title: 'Component Gallery' }}
          />
          <Stack.Screen
            name="report/index"
            options={{ title: 'Make a report', headerBackTitle: 'Back' }}
          />
          <Stack.Screen
            name="report/category"
            options={{ title: 'Choose a category' }}
          />
          <Stack.Screen
            name="report/details"
            options={{ title: 'Describe the issue' }}
          />
          <Stack.Screen
            name="report/location"
            options={{ title: 'Location privacy' }}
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
