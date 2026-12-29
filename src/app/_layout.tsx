import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { LockProvider } from '../components/Lock';
import { StoreProvider } from '../store';
import { color, type } from '../theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

const fallback = (state: 'loading' | 'failed') => (
  <View style={{ flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
    {state === 'failed' && (
      <Text style={[type.body, { textAlign: 'center' }]}>Your saved data could not be opened. Nothing has been changed. Close the app and open it again.</Text>
    )}
  </View>
);

export default function RootLayout() {
  return (
    <LockProvider>
      <StoreProvider fallback={fallback}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            presentation: 'modal',
            headerTintColor: color.brand,
            headerStyle: { backgroundColor: color.card },
            headerTitleStyle: { color: color.ink },
            contentStyle: { backgroundColor: color.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Planner 2027' }} />
          <Stack.Screen name="task" options={{ title: 'Task' }} />
          <Stack.Screen name="entry" options={{ title: 'Calendar entry' }} />
          <Stack.Screen name="project" options={{ title: 'Project' }} />
          <Stack.Screen name="walk" options={{ title: 'Walk' }} />
          <Stack.Screen name="workout" options={{ title: 'Workout' }} />
          <Stack.Screen name="goal" options={{ title: 'Goal' }} />
          <Stack.Screen name="subject" options={{ title: 'Subject' }} />
          <Stack.Screen name="file" options={{ title: 'File' }} />
          <Stack.Screen name="folder" options={{ title: 'Folder' }} />
          <Stack.Screen name="view" options={{ title: '' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="study" options={{ title: 'Study time' }} />
        </Stack>
      </StoreProvider>
    </LockProvider>
  );
}
