import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Empty, Notice } from '../components/ui';
import { Viewer } from '../components/Viewer';
import { openFile } from '../lib/fileStore';
import { fullName } from '../lib/files';
import { useStore } from '../store';
import { color, space } from '../theme';

export default function ViewScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useStore();
  const { bottom } = useSafeAreaInsets();
  const file = data.files.find((f) => f.id === id);
  const [failed, setFailed] = useState(false);
  const [noApp, setNoApp] = useState(false);
  if (!file) return null;
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ title: fullName(file) }} />
      <View style={{ flex: 1 }}>
        {failed ? <Empty icon="alert-circle-outline" title="Could not show this file" text="It may be damaged or locked with a password. Another app may be able to open it." /> : <Viewer file={file} onFail={() => setFailed(true)} />}
      </View>
      <View style={{ padding: space.md, paddingBottom: Math.max(bottom, space.md), gap: space.sm, backgroundColor: color.card }}>
        {noApp && <Notice text="No other app on this phone can open this file." />}
        <Button kind="quiet" icon="open-outline" label="Open in another app" onPress={() => openFile(file).then((ok) => setNoApp(!ok), () => setNoApp(true))} />
      </View>
    </View>
  );
}
