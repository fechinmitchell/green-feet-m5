import { Text } from 'react-native';
import { ballsText, cupsText, type Aim } from '../core';
import { useStore } from '../state/store';
import { StartLineArt } from './StartLineArt';
import { fmtSmall } from '../state/units';
import { B, Card, P, s } from './kit';

/** The answer: where to start the putt, in cups and as a spot by the putter. */
export function StartLineCard({ aim }: { aim: Aim }) {
  const { settings } = useStore();
  return (
    <Card>
      <Text style={s.big}>
        {!aim.ok ? 'Too steep to hold' : !aim.cups ? 'Aim at the hole centre' : settings.units === 'cm' ? `Aim ${fmtSmall(aim.holeCm ?? 0, settings.distUnit)} ${aim.highSide}` : `Aim ${cupsText(aim.cups)} ${aim.highSide}`}
      </Text>
      {aim.ok && !!aim.cups && (
        <Text style={[s.muted, { textAlign: 'center', marginTop: -6 }]}>
          {settings.units === 'cm' ? cupsText(aim.cups) : fmtSmall(aim.holeCm ?? 0, settings.distUnit)} {aim.highSide} of the hole centre
        </Text>
      )}
      {aim.ok && <StartLineArt aim={aim} putterM={settings.putterM} />}
      {aim.ok && !!aim.cups && (
        <P center>
          <B>Putter spot: {aim.balls ? `${ballsText(aim.balls)} ${aim.highSide}` : 'on the line'}</B>. Lay your putter from the ball toward the hole centre and pick a spot {aim.balls ? `about ${fmtSmall(aim.spotCm ?? 0, settings.distUnit)} to the ${aim.highSide} of its far end` : 'at its far end'}.
        </P>
      )}
      <P muted center>
        {aim.ok ? `Roll it over the spot at dying pace, so it would finish ${settings.distUnit === 'ft' ? '1 to 1½ ft' : '30 to 45 cm'} past the hole.` : 'This downhill slope is steeper than the green can hold. Any putt will roll on past the hole.'}
      </P>
    </Card>
  );
}
