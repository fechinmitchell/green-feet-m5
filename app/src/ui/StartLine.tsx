import { Text } from 'react-native';
import { ballsText, cupsText, type Aim } from '../core';
import { useStore } from '../state/store';
import { PutterSpot } from './PutterSpot';
import { B, Card, P, s } from './kit';

/** The answer: where to start the putt, in cups and as a spot by the putter. */
export function StartLineCard({ aim }: { aim: Aim }) {
  const { settings } = useStore();
  return (
    <Card>
      <Text style={s.big}>
        {!aim.ok ? 'Too steep to hold' : !aim.cups ? 'Start at the hole centre' : settings.units === 'cm' ? `Start ${aim.holeCm} cm ${aim.highSide}` : `Start ${cupsText(aim.cups)} ${aim.highSide}`}
      </Text>
      {aim.ok && <PutterSpot cups={aim.cups ?? 0} balls={aim.balls ?? 0} highSide={aim.highSide} />}
      {aim.ok && !!aim.cups && (
        <P center>
          <B>Putter spot: {aim.balls ? `${ballsText(aim.balls)} ${aim.highSide}` : 'on the line'}</B>. Lay your putter from the ball toward the hole centre and pick a spot {aim.balls ? `about ${aim.spotCm?.toFixed(1)} cm to the ${aim.highSide} of its far end` : 'at its far end'}.
        </P>
      )}
      <P muted center>
        {aim.ok ? 'Roll it over the spot at dying pace, so it would finish 30 to 45 cm past the hole.' : 'This downhill slope is steeper than the green can hold. Any putt will roll on past the hole.'}
      </P>
    </Card>
  );
}
