import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { MODULES, PRACTICE_ROUND } from '../learn/content';
import { moduleStatus, nextStep } from '../learn/progress';
import { useStore } from '../state/store';
import { B, Card, Grid, P, Screen, s } from '../ui/kit';
import { C } from '../ui/theme';

export default function Learn() {
  const state = useStore();
  const next = nextStep(state);
  return (
    <Screen width="wide">
      <P>
        The <B>Fall Line Read</B> in four steps: <B>Find</B> the fall line, <B>Feel</B> the tilt, <B>Factor</B> pace and hill, <B>Fix</B> the start line.
      </P>
      <Grid cols={2}>
        {MODULES.map((m, i) => {
          const st = moduleStatus(state, m.id);
          const isNext = next.moduleId === m.id;
          return (
            <Card
              key={m.id}
              style={{
                flexGrow: 1,
                ...(isNext ? { borderColor: C.green, borderWidth: 2 } : {}),
              }}
            >
              <View style={s.row}>
                <Text style={[s.muted, { fontWeight: '700' }]}>
                  {i + 1} · {m.step.toUpperCase()}
                </Text>
                <Text style={[s.muted, { color: st.passed ? C.green : C.muted, fontWeight: '700' }]}>{st.passed ? 'Passed ✓' : `${st.lessons}/${st.totalLessons} lessons`}</Text>
              </View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>{m.title}</Text>
              <P muted>{m.summary}</P>
              {m.lessons.map((l) => (
                <Row
                  key={l.id}
                  done={!!state.lessonsDone[l.id]}
                  title={`${l.title} · ${l.minutes} min`}
                  onPress={() =>
                    router.push({
                      pathname: '/lesson/[id]',
                      params: { id: l.id },
                    })
                  }
                />
              ))}
              <Row done={st.passed} title={`Drill: ${m.drill.title}`} sub={m.drill.pass} onPress={() => router.push({ pathname: '/drill/[id]', params: { id: m.id } })} />
              <P muted>Unlocks: {m.unlocks}</P>
            </Card>
          );
        })}
      </Grid>
      <Card tone="good">
        <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>7 · {PRACTICE_ROUND.title}</Text>
        <P>{PRACTICE_ROUND.text}</P>
      </Card>
    </Screen>
  );
}

function Row({ done, title, sub, onPress }: { done: boolean; title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        paddingVertical: 8,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: 2,
          borderColor: done ? C.green : C.line,
          backgroundColor: done ? C.green : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done && <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: C.ink }}>{title}</Text>
        {sub ? <Text style={s.muted}>{sub}</Text> : null}
      </View>
      <Text style={{ color: C.muted, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}
