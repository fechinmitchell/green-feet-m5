import { router } from 'expo-router';
import { Linking, Platform, Switch, Text, View } from 'react-native';
import { store, useStore } from '../state/store';
import { AccountCard } from '../ui/AccountCard';
import { account, useAccount } from '../account/account';
import { useState } from 'react';
import { B, Button, Card, Chips, P, Screen, Stepper, s } from '../ui/kit';

export default function Settings() {
  const { settings } = useStore();
  const acct = useAccount();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const inches = Math.round(settings.putterM / 0.0254);
  return (
    <Screen>
      <AccountCard />
      <Card>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <B>Guess first</B>
            <P muted>Name the tilt before the sticks show it, so your feet get trained.</P>
          </View>
          <Switch value={settings.guessFirst} onValueChange={(guessFirst) => store.setSettings({ guessFirst })} />
        </View>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <B>Speak drill steps</B>
            <P muted>Reads each drill step aloud, so the phone can stay in your pocket.</P>
          </View>
          <Switch value={settings.speak} onValueChange={(speak) => store.setSettings({ speak })} />
        </View>
      </Card>
      <Card>
        <B>Start line shown in</B>
        <Chips
          value={settings.units}
          onChange={(units) => store.setSettings({ units })}
          options={[
            { value: 'cups', label: 'Cups' },
            { value: 'cm', label: 'cm or inches' },
          ]}
        />
      </Card>
      <Card>
        <B>Personal tuning</B>
        <Stepper
          label="Putter length"
          value={`${inches} in`}
          onMinus={() => store.setSettings({ putterM: Math.max(30, inches - 1) * 0.0254 })}
          onPlus={() => store.setSettings({ putterM: Math.min(38, inches + 1) * 0.0254 })}
        />
        <Stepper
          label="Break scale"
          value={`${settings.breakScale.toFixed(2)}×`}
          onMinus={() => store.setSettings({ breakScale: Math.max(0.6, +(settings.breakScale - 0.05).toFixed(2)) })}
          onPlus={() => store.setSettings({ breakScale: Math.min(1.6, +(settings.breakScale + 0.05).toFixed(2)) })}
        />
        <P muted>If you keep missing on the low side, raise the break scale. If you keep missing high, lower it.</P>
        <Stepper
          label="Hole-half weight"
          value={`${Math.round(settings.holeWeight * 100)}%`}
          onMinus={() => store.setSettings({ holeWeight: Math.max(0.5, +(settings.holeWeight - 0.05).toFixed(2)) })}
          onPlus={() => store.setSettings({ holeWeight: Math.min(0.85, +(settings.holeWeight + 0.05).toFixed(2)) })}
        />
      </Card>
      <Button title="Connect sticks" sub="Pair, set left and right, demo mode" onPress={() => router.push('/sticks')} />
      <Button title="Calibrate" onPress={() => router.push('/calibrate')} />
      {Platform.OS === 'web' && (
        <Button kind="ghost" title="Update stick firmware" sub="Opens the installer (Chrome on a computer, stick plugged in by USB)" onPress={() => Linking.openURL('/classic/admin')} />
      )}
      <Card tone="warn">
        <Text style={s.p}>
          <B>Practice only.</B> Green Feet is a teaching and learning aid. Using it, or any device that measures slope, in a match or competition is against the Rules of Golf.
        </Text>
      </Card>
      <Button kind="ghost" title="Show the welcome tour again" onPress={() => store.setSettings({ practiceOk: false })} />
      <Button kind="ghost" title="Clear putt and lesson history" onPress={() => store.clearHistory()} />
      {acct.user &&
        (confirmDelete ? (
          <Card tone="bad">
            <P>Delete your account and the progress saved with it? This can’t be undone. Progress on this device stays until you clear it.</P>
            <Button
              title="Yes, delete my account"
              onPress={async () => {
                await account.deleteAccount();
                setConfirmDelete(false);
              }}
            />
            <Button kind="ghost" title="Cancel" onPress={() => setConfirmDelete(false)} />
          </Card>
        ) : (
          <Button kind="ghost" title="Delete my account" onPress={() => setConfirmDelete(true)} />
        ))}
      <Button kind="ghost" title="Privacy policy" onPress={() => router.push('/privacy')} />
    </Screen>
  );
}
