import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import { unlock } from '../lib/lock';
import { color, space, type } from '../theme';
import { Button, Icon } from './ui';

// Kept apart from the planner's data: a lock belongs to one phone, not to a backup.
const KEY = 'planner-2027-lock';
/** Time away before the lock closes, so picking a photo does not lock the app. */
const GRACE_MS = 60_000;

const Ctx = createContext<{ on: boolean; setOn: (on: boolean) => Promise<void> }>({ on: false, setOn: async () => {} });
export const useLock = () => useContext(Ctx);

export function LockProvider({ children }: { children: ReactNode }) {
  const [on, setOnState] = useState<boolean>();
  const [locked, setLocked] = useState(false);
  const [away, setAway] = useState(false);
  const asking = useRef(false);
  const leftAt = useRef<number>(undefined);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(
      (v) => {
        setLocked(v === '1');
        setOnState(v === '1');
      },
      // Unreadable setting: lock, since the owner can always get in.
      () => {
        setLocked(true);
        setOnState(true);
      },
    );
  }, []);

  const ask = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      if (await unlock('Unlock Planner 2027')) setLocked(false);
    } catch (e) {
      console.warn('Unlocking failed', e);
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    if (locked) ask();
  }, [locked, ask]);

  useEffect(() => {
    if (!on) return;
    const sub = AppState.addEventListener('change', (s) => {
      setAway(s !== 'active');
      if (asking.current) return;
      if (s === 'background') leftAt.current ??= Date.now();
      if (s === 'active') {
        if (leftAt.current && Date.now() - leftAt.current >= GRACE_MS) setLocked(true);
        leftAt.current = undefined;
      }
    });
    return () => sub.remove();
  }, [on]);

  const setOn = useCallback(async (next: boolean) => {
    await AsyncStorage.setItem(KEY, next ? '1' : '0');
    setOnState(next);
  }, []);

  if (on === undefined) return <View style={s.cover} />;
  // The cover also hides the planner in the app switcher on iPhone.
  const covered = on && (locked || away);
  return (
    <Ctx.Provider value={{ on, setOn }}>
      <View style={{ flex: 1 }} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} aria-hidden={covered}>
        {children}
      </View>
      {covered && (
        <Overlay>
          <View style={s.cover} accessibilityViewIsModal>
            <Icon name="lock-closed" size={48} tint={color.brand} />
            <Text style={type.title}>Planner 2027</Text>
            {locked && <Button label="Unlock" onPress={ask} />}
          </View>
        </Overlay>
      )}
    </Ctx.Provider>
  );
}

// iPhone shows forms above the app's main view, so the cover needs its own window there.
const Overlay = ({ children }: { children: ReactNode }) => (Platform.OS === 'ios' ? <FullWindowOverlay>{children}</FullWindowOverlay> : children);

const s = StyleSheet.create({
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, elevation: 100, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center', gap: space.lg },
});
