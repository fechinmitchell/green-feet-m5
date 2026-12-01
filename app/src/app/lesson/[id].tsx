import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { lessonById } from '../../learn/content';
import { store } from '../../state/store';
import { B, Button, Card, Chips, P, Screen, s } from '../../ui/kit';
import { C } from '../../ui/theme';
import { LessonArt } from '../../ui/LessonArt';

export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const found = lessonById(String(id));
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  if (!found)
    return (
      <Screen>
        <P>Lesson not found.</P>
      </Screen>
    );
  const { lesson, module } = found;
  const nCards = lesson.cards.length;
  const inQuiz = i >= nCards;
  const card = lesson.cards[i];
  const allAnswered = lesson.quiz.every((_, q) => answers[q] != null);
  const right = lesson.quiz.filter((q, n) => answers[n] === q.answer).length;

  return (
    <Screen>
      <Stack.Screen options={{ title: lesson.title }} />
      <Text style={s.muted}>
        {module.title} · {inQuiz ? 'Quiz' : `Card ${i + 1} of ${nCards}`}
      </Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[...lesson.cards, null].map((_, n) => (
          <View key={n} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: n <= i ? C.green : C.line }} />
        ))}
      </View>

      {!inQuiz && card && (
        <Card style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
          {card.picture && (
            <View style={{ backgroundColor: C.bg, padding: 12 }}>
              <LessonArt picture={card.picture} />
            </View>
          )}
          <View style={{ padding: 16, gap: 8 }}>
            <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{card.title}</Text>
            <P>{card.body}</P>
          </View>
        </Card>
      )}

      {inQuiz &&
        lesson.quiz.map((q, n) => (
          <Card key={n} tone={answers[n] == null ? undefined : answers[n] === q.answer ? 'good' : 'bad'}>
            <B>{q.q}</B>
            <Chips
              value={answers[n] != null ? String(answers[n]) : null}
              onChange={(v) => setAnswers({ ...answers, [n]: Number(v) })}
              options={q.options.map((o, k) => ({ value: String(k), label: o }))}
            />
            {answers[n] != null && (
              <P muted>
                {answers[n] === q.answer ? 'Right. ' : 'Not quite. '}
                {q.why}
              </P>
            )}
          </Card>
        ))}

      {!inQuiz ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {i > 0 && (
            <View style={{ flex: 1 }}>
              <Button title="Back" onPress={() => setI(i - 1)} />
            </View>
          )}
          <View style={{ flex: 2 }}>
            <Button kind="primary" title={i === nCards - 1 ? 'Quiz' : 'Next'} onPress={() => setI(i + 1)} />
          </View>
        </View>
      ) : (
        <Button
          kind="primary"
          title={allAnswered ? `Done (${right} of ${lesson.quiz.length} right)` : 'Answer all questions'}
          disabled={!allAnswered}
          onPress={() => {
            store.lessonDone(lesson.id);
            const nextLesson = module.lessons[module.lessons.findIndex((l) => l.id === lesson.id) + 1];
            if (nextLesson) router.replace({ pathname: '/lesson/[id]', params: { id: nextLesson.id } });
            else router.replace({ pathname: '/drill/[id]', params: { id: module.id } });
          }}
        />
      )}
    </Screen>
  );
}
