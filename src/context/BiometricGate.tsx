// src/context/BiometricGate.tsx
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  AppState,
  AppStateStatus,
} from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Fingerprint, Lock } from 'lucide-react-native';
import { useAuth } from './AuthContext';

const BACKGROUND_LOCK_MS = 30 * 1000; // Auto-lock if in background > 30 seconds

interface BiometricContextValue {
  lockNow: () => void;
}

const BiometricContext = createContext<BiometricContextValue | null>(null);

export function BiometricGate({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const backgroundedAtRef = useRef<number | null>(null);

  const promptUnlock = useCallback(async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        setLocked(false);
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock MotoVault',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });

      if (result.success) {
        setLocked(false);
      } else {
        setErrorMsg('Authentication cancelled or failed.');
      }
    } catch {
      setErrorMsg('Could not verify device lock.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setLocked(false);
      backgroundedAtRef.current = null;
      return;
    }

    const handleState = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
      } else if (nextState === 'active') {
        const leftAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (leftAt !== null && Date.now() - leftAt > BACKGROUND_LOCK_MS) {
          setLocked(true);
        }
      }
    };

    const sub = AppState.addEventListener('change', handleState);
    return () => sub.remove();
  }, [user]);

  useEffect(() => {
    if (user && locked && !busy) {
      promptUnlock();
    }
  }, [user, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  const lockNow = useCallback(() => {
    if (user) setLocked(true);
  }, [user]);

  return (
    <BiometricContext.Provider value={{ lockNow }}>
      {children}

      {user && locked && (
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <View style={styles.iconBadge}>
              <Lock color="#f59e0b" size={28} />
            </View>
            <Text style={styles.title}>MotoVault Auto-Locked</Text>
            <Text style={styles.subtitle}>
              App was in background for over 30 seconds. Unlock to continue.
            </Text>

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

            <TouchableOpacity
              style={styles.button}
              onPress={promptUnlock}
              disabled={busy}
              activeOpacity={0.85}
            >
              <Fingerprint color="#020617" size={20} />
              <Text style={styles.buttonText}>
                {busy ? 'Verifying...' : 'Unlock MotoVault'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </BiometricContext.Provider>
  );
}

export function useBiometric(): BiometricContextValue {
  const ctx = useContext(BiometricContext);
  if (!ctx) {
    throw new Error('useBiometric must be used inside BiometricGate');
  }
  return ctx;
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.96)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 999,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#0f172a',
    borderColor: '#1e293b',
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  errorText: {
    fontSize: 12,
    color: '#fb7185',
    textAlign: 'center',
    marginTop: 10,
  },
  button: {
    marginTop: 20,
    backgroundColor: '#f59e0b',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#020617',
    fontWeight: '800',
    fontSize: 13,
  },
});