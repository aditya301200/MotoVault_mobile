// src/tabs/LoginScreen.tsx
import React from 'react';
import {
  Image,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { ShieldCheck, Clock, LogIn } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { IS_PROD } from '../config/env';

export default function LoginScreen() {
  const { loginWithGoogle, authError, sessionExpired, authLoading } = useAuth();

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.card}>
        <Image
                source={require('../../assets/icon.png')}
                style={styles.logoImage}
                resizeMode="cover"
              />

        <Text style={styles.title}>
          {IS_PROD ? 'MotoVault' : 'MotoVault (Test)'}
        </Text>
        <Text style={styles.subtitle}>
          Fuel, KMPL, Shared Settlements & Service Tracker
        </Text>

        {sessionExpired && (
          <View style={styles.warnBox}>
            <Clock color="#fbbf24" size={16} />
            <Text style={styles.warnText}>
              Logged out due to 10 minutes of inactivity.
            </Text>
          </View>
        )}

        {authError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{authError}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.googleBtn}
          onPress={loginWithGoogle}
          disabled={authLoading}
          activeOpacity={0.85}
        >
          <LogIn color="#020617" size={18} />
          <Text style={styles.googleBtnText}>
            {authLoading ? 'Signing in...' : 'Continue with Google'}
          </Text>
        </TouchableOpacity>

        <View style={styles.footer}>
          <ShieldCheck color="#34d399" size={15} />
          <Text style={styles.footerText}>
            Protected by Supabase Auth & Row Level Security
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#020617',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 28,
    padding: 28,
    alignItems: 'center',
  },
  logoImage: {
      width: 72,
      height: 72,
      borderRadius: 18,
      marginBottom: 16,
      overflow: 'hidden',
    },
  title: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  warnBox: {
    marginTop: 16,
    width: '100%',
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  warnText: {
    color: '#fcd34d',
    fontSize: 12,
    fontWeight: '600',
  },
  errorBox: {
    marginTop: 16,
    width: '100%',
    backgroundColor: 'rgba(244, 63, 94, 0.14)',
    borderColor: 'rgba(244, 63, 94, 0.35)',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    color: '#fda4af',
    fontSize: 12,
    textAlign: 'center',
  },
  googleBtn: {
    marginTop: 22,
    width: '100%',
    backgroundColor: '#ffffff',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBtnText: {
    color: '#020617',
    fontSize: 14,
    fontWeight: '800',
  },
  footer: {
    marginTop: 22,
    paddingTop: 18,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    color: '#64748b',
    fontSize: 11,
  },
});