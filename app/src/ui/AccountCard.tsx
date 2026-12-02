import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, TextInput, View } from 'react-native';
import { account, useAccount } from '../account/account';
import { Icon } from './Icon';
import { Button, Card, Chips, s } from './kit';
import { C } from './theme';

/** Sign in (Google or email) to keep progress across devices. */
export function AccountCard() {
  const a = useAccount();
  const [email, setEmail] = useState(false);
  if (a.user)
    return (
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {a.user.photo ? <Image source={{ uri: a.user.photo }} style={{ width: 40, height: 40, borderRadius: 20 }} /> : <Icon name="account-circle" size={40} color={C.green} />}
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{a.user.name || a.user.email}</Text>
            <Text style={s.muted}>{a.syncing ? 'Syncing…' : a.lastSync ? 'Progress saved to your account' : 'Signed in'}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => account.signOut()} hitSlop={8}>
            <Text style={{ color: C.green, fontWeight: '800' }}>Sign out</Text>
          </Pressable>
        </View>
        {a.error ? <Text style={{ color: C.flag }}>{a.error}</Text> : null}
      </Card>
    );
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="cloud-check-outline" size={30} color={C.green} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>Save your progress</Text>
          <Text style={s.muted}>{a.available ? 'Sign in to keep your reads, lessons and feel score on every device.' : a.why}</Text>
        </View>
      </View>
      {a.available && a.google && !email && <GoogleButton />}
      {a.available && (email || !a.google ? <EmailForm /> : <Button kind="ghost" title="Sign in with email" onPress={() => setEmail(true)} />)}
      {a.error ? <Text style={{ color: a.error.startsWith('We sent') ? C.green : C.flag }}>{a.error}</Text> : null}
    </Card>
  );
}

function GoogleButton() {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => account.signIn()}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: C.line,
        backgroundColor: '#fff',
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name="google" size={20} color="#4285F4" />
      <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink }}>Sign in with Google</Text>
    </Pressable>
  );
}

function EmailForm() {
  const [mode, setMode] = useState<'in' | 'new'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    await account.signInEmail(email, pw, mode === 'new');
    setBusy(false);
  };
  const input = { borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16, color: C.ink, backgroundColor: '#fff' } as const;
  return (
    <View style={{ gap: 10 }}>
      <Chips
        value={mode}
        onChange={setMode}
        options={[
          { value: 'in', label: 'I have an account' },
          { value: 'new', label: 'New here' },
        ]}
      />
      <TextInput
        style={input}
        placeholder="Email"
        placeholderTextColor={C.muted}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
      />
      <TextInput
        style={input}
        placeholder={mode === 'new' ? 'Choose a password (6+ characters)' : 'Password'}
        placeholderTextColor={C.muted}
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
        onSubmitEditing={go}
      />
      <Button kind="primary" title={busy ? 'One moment…' : mode === 'new' ? 'Create account' : 'Sign in'} disabled={busy || !email || !pw} onPress={go} />
      {mode === 'in' && (
        <Pressable accessibilityRole="button" onPress={() => account.resetPassword(email)} disabled={!email}>
          <Text style={{ color: email ? C.green : C.muted, fontWeight: '700', textAlign: 'center' }}>Forgot password?</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A short nudge on Home: sign in to keep progress. */
export function SignInNudge({ onClose }: { onClose?: () => void }) {
  const a = useAccount();
  if (!a.available || a.user) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.greenSoft, borderWidth: 1, borderColor: '#CFE3D6' }}>
      <Icon name="cloud-check-outline" size={28} color={C.green} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>Save your progress</Text>
        <Text style={s.muted}>Sign in so your reads and lessons follow you to any device.</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/settings')}
        style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.8 : 1 })}
      >
        <Text style={{ fontWeight: '800', color: C.ink }}>Sign in</Text>
      </Pressable>
      {onClose && (
        <Pressable accessibilityRole="button" accessibilityLabel="Not now" onPress={onClose} hitSlop={10}>
          <Icon name="close" size={20} color={C.muted} />
        </Pressable>
      )}
    </View>
  );
}
