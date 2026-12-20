import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { loadPrefs } from '../src/lib/prefs';
import { unlockSpeech } from '../src/lib/speech';

export default function Layout() {
  useEffect(() => {
    void loadPrefs();
    unlockSpeech();
  }, []);
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
