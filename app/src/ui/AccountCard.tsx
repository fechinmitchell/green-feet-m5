import { Image, Pressable, Text, View } from 'react-native';
import { account, useAccount } from '../account/account';
import { Icon } from './Icon';
import { Card, s } from './kit';
import { C } from './theme';

/** Sign in with Google to keep progress across devices. */
export function AccountCard() {
  const a = useAccount();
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
          <Text style={s.muted}>{a.available ? 'Sign in with Google to keep your reads, lessons and feel score on every device.' : a.why}</Text>
        </View>
      </View>
      {a.available && (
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
      )}
      {a.error ? <Text style={{ color: C.flag }}>{a.error}</Text> : null}
    </Card>
  );
}

/** A short nudge on Home and the welcome screen: sign in to keep progress. */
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
        onPress={() => account.signIn()}
        style={({ pressed }) => ({ flexDirection: 'row', gap: 6, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.8 : 1 })}
      >
        <Icon name="google" size={16} color="#4285F4" />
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
