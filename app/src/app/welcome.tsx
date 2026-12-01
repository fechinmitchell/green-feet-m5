import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { store } from '../state/store';
import { B, Button, Card, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

export default function Welcome() {
  const go = (path: 'read' | 'learn') => {
    store.setSettings({ practiceOk: true, path, guessFirst: path === 'learn' });
    router.replace('/');
  };
  return (
    <Screen>
      <View style={{ height: 40 }} />
      <Text style={[s.h1, { color: C.green, fontSize: 34 }]}>Green Feet</Text>
      <P>Learn to read greens with your feet. Two small sticks on your shoes measure the slope, so you can check what you felt and see where to start the putt.</P>
      <Card tone="warn">
        <P>
          <B>For practice only.</B> Green Feet is a teaching and learning aid for the practice green and practice rounds. Using it, or any device that measures slope, in a match or competition is against the Rules of Golf.
        </P>
      </Card>
      <P>What would you like to do first? You can switch any time.</P>
      <Button kind="primary" title="Teach me to read greens" sub="Short lessons, then drills on the practice green" onPress={() => go('learn')} />
      <Button title="Just read putts" sub="Quick Read straight away, no lessons needed" onPress={() => go('read')} />
      <P muted>By continuing you agree to use Green Feet for practice only.</P>
    </Screen>
  );
}
