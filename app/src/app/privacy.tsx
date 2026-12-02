// Privacy policy. Public (no sign-in or welcome needed), so the App Store and
// Google Play can link to it: https://<site>/privacy
import { Text, View } from 'react-native';
import { H1, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

const UPDATED = '1 December 2026';

const SECTIONS: [string, string][] = [
  [
    'What Green Feet is',
    'Green Feet is a practice aid that teaches you to read putting greens. It works with two optional slope sticks that clip to your shoes. It is for the practice green and practice rounds only.',
  ],
  [
    'What stays on your device',
    'Your putt reads, guesses, lesson progress, drill scores, settings and stick calibration are saved on your phone or in your browser. Without an account, nothing leaves your device.',
  ],
  [
    'If you create an account',
    'If you sign in (with Google or with an email and password), we store your name, email address and profile picture from that sign-in, plus a copy of your practice history (putt reads, lessons, drill scores) so it follows you to other devices. This is stored with Google Firebase (Authentication and Cloud Firestore). Only you can read your data.',
  ],
  ['Bluetooth', 'The app uses Bluetooth only to talk to Green Feet slope sticks. It does not use Bluetooth to find your location, and it does not collect information about other Bluetooth devices.'],
  ['What we don’t do', 'No advertising, no tracking across other apps or websites, no selling or sharing of your data, and no location data.'],
  [
    'Deleting your data',
    'In the app, go to Settings › Delete my account. This deletes your account and the practice history saved with it. Data saved on your device is removed when you clear the app’s history in Settings or uninstall the app.',
  ],
  ['Children', 'Green Feet is not directed at children under 13, and we do not knowingly collect their data.'],
  ['Changes', 'If this policy changes, we will update this page and the date below.'],
];

export default function Privacy() {
  return (
    <Screen>
      <H1>Privacy policy</H1>
      <Text style={s.muted}>Last updated {UPDATED}</Text>
      {SECTIONS.map(([title, body]) => (
        <View key={title} style={{ gap: 4 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{title}</Text>
          <P>{body}</P>
        </View>
      ))}
    </Screen>
  );
}
