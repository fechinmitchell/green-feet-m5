import { router, Stack, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useStore } from '../state/store';
import { C } from '../ui/theme';
import { UnitToggle } from '../ui/Pickers';
import { AppFrame } from '../ui/AppFrame';

// Opening any screen directly (a web link, a refresh) still leaves Home underneath it.
export const unstable_settings = { initialRouteName: 'index' };

export default function RootLayout() {
  const { settings } = useStore();
  const segments = useSegments();
  // New visitors land on the welcome tour (the privacy page stays open to all).
  useEffect(() => {
    const here = segments[0] as string | undefined;
    if (!settings.practiceOk && here !== 'welcome' && here !== 'privacy') router.replace('/welcome');
  }, [settings.practiceOk, segments]);
  return (
    <AppFrame>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.green },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: C.bg },
          headerRight: () => <UnitToggle />,
        }}
      >
        {/* The welcome tour shows until the person has agreed to the practice-only rule. */}
        <Stack.Protected guard={settings.practiceOk}>
          <Stack.Screen name="index" options={{ headerShown: false, title: 'Green Feet' }} />
          <Stack.Screen name="read" options={{ title: 'Read with sticks' }} />
          <Stack.Screen name="feel" options={{ title: 'Read by feel' }} />
          <Stack.Screen name="guide" options={{ title: 'How to read a putt' }} />
          <Stack.Screen name="learn" options={{ title: 'Learn' }} />
          <Stack.Screen name="progress" options={{ title: 'Progress' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="sticks" options={{ title: 'Connect sticks' }} />
          <Stack.Screen name="calibrate" options={{ title: 'Calibrate' }} />
          <Stack.Screen name="stick-firmware" options={{ title: 'Update stick firmware' }} />
          <Stack.Screen name="lesson/[id]" options={{ title: 'Lesson' }} />
          <Stack.Screen name="drill/[id]" options={{ title: 'Drill' }} />
          <Stack.Screen name="putter/index" options={{ title: 'Putter Control' }} />
          <Stack.Screen name="putter/connect" options={{ title: 'Connect your putter stick' }} />
          <Stack.Screen name="putter/setup" options={{ title: 'Set up your putter' }} />
          <Stack.Screen name="putter/play" options={{ title: 'Putter Control', headerStyle: { backgroundColor: '#0E1F15' } }} />
          <Stack.Screen name="putter/session" options={{ title: 'Session' }} />
        </Stack.Protected>
        <Stack.Protected guard={!settings.practiceOk}>
          <Stack.Screen name="welcome" options={{ headerShown: false, title: 'Welcome' }} />
        </Stack.Protected>
        {/* Always reachable, so the app stores can link to it. */}
        <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
      </Stack>
    </AppFrame>
  );
}
