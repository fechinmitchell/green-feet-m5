import { Text, View } from 'react-native';
import { bandAccuracy, feelScore, missPattern } from '../learn/progress';
import { useStore } from '../state/store';
import { AccountCard } from '../ui/AccountCard';
import { cupsText } from '../core';
import { B, Card, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

export default function Progress() {
  const state = useStore();
  const { putts } = state;
  const feel = feelScore(state);
  const band = bandAccuracy(state);
  const miss = missPattern(state);
  const holed = putts.filter((p) => p.outcome === 'holed').length;
  const logged = putts.filter((p) => p.outcome && p.outcome !== 'skipped').length;
  return (
    <Screen>
      <AccountCard />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat label="Feel score" value={feel != null ? `${feel}` : '–'} />
        <Stat label="Tilt band right" value={band != null ? `${band}%` : '–'} />
        <Stat label="Putts read" value={`${putts.length}`} />
        <Stat label="Holed" value={logged ? `${Math.round((holed / logged) * 100)}%` : '–'} />
      </View>
      <P muted>Feel score (0 to 100) compares your last 20 guesses with the sticks. It is the number that shows you are learning to read greens on your own.</P>
      {miss && <Card tone="good"><P>{miss}</P></Card>}
      <Card>
        <B>Recent putts</B>
        {putts.length === 0 && <P muted>No putts yet. Every putt you read shows up here.</P>}
        {putts
          .slice(-15)
          .reverse()
          .map((p) => (
            <View key={p.at} style={[s.row, { paddingVertical: 4 }]}>
              <Text style={s.muted}>{new Date(p.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</Text>
              <Text style={[s.p, { flex: 1, marginLeft: 8 }]}>
                {p.aim ? (p.aim.cups ? `${cupsText(p.aim.cups)} ${p.aim.breaks === 'left' ? 'right' : 'left'}` : 'centre') : '–'}
                {p.guess ? <Text style={s.muted}> · guessed {p.guess.band}</Text> : null}
              </Text>
              <Text style={[s.muted, { fontWeight: '700', color: p.outcome === 'holed' ? C.green : C.muted }]}>{p.outcome ?? ''}</Text>
            </View>
          ))}
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexBasis: 160, flexGrow: 1, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 14 }}>
      <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink }}>{value}</Text>
      <Text style={s.muted}>{label}</Text>
    </View>
  );
}
