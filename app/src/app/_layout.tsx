import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { C } from '../ui/theme';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: C.green },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: C.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="sticks" options={{ title: 'Sticks' }} />
        <Stack.Screen name="calibrate" options={{ title: 'Calibrate' }} />
        <Stack.Screen name="read" options={{ title: 'Quick Read' }} />
        <Stack.Screen name="lesson/[id]" options={{ title: 'Lesson' }} />
        <Stack.Screen name="drill/[id]" options={{ title: 'Drill' }} />
      </Stack>
    </>
  );
}
