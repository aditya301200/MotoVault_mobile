
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, Session } from '@supabase/supabase-js';
import {
  GoogleSignin,
  isSuccessResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import { supabase } from '../config/supabase';
import { GOOGLE_WEB_CLIENT_ID, validateEnv } from '../config/env';

const INACTIVITY_LOGOUT_MS = 15 * 24 * 60 * 60 * 1000; // 15 days no login/use auto-logout
const LAST_ACTIVITY_KEY = '@motovault_last_activity_ms';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authLoading: boolean;
  authError: string;
  sessionExpired: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: (expired?: boolean) => Promise<void>;
  recordActivity: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);

  const lastActiveRef = useRef<number>(Date.now());

  useEffect(() => {
    GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      offlineAccess: false,
    });

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const logout = useCallback(async (expired = false) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await GoogleSignin.signOut().catch(() => {});
      await supabase.auth.signOut();
      setSessionExpired(Boolean(expired));
    } catch (err: any) {
      setAuthError(err?.message || 'Could not sign out.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const recordActivity = useCallback(() => {
    const now = Date.now();
    lastActiveRef.current = now;
    AsyncStorage.setItem(LAST_ACTIVITY_KEY, String(now)).catch(() => {});
  }, []);

  // 15-day no login/use auto-logout check across app restarts and foreground resume
  useEffect(() => {
    if (!user) return;

    const checkInactivityExpiry = async () => {
      const savedRaw = await AsyncStorage.getItem(LAST_ACTIVITY_KEY).catch(
        () => null
      );
      const lastMs = savedRaw ? Number(savedRaw) : lastActiveRef.current;
      if (lastMs && Date.now() - lastMs >= INACTIVITY_LOGOUT_MS) {
        await AsyncStorage.removeItem(LAST_ACTIVITY_KEY).catch(() => {});
        logout(true);
      } else {
        recordActivity();
      }
    };

    checkInactivityExpiry();

    const handleAppState = (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        checkInactivityExpiry();
      } else {
        recordActivity();
      }
    };

    const appSub = AppState.addEventListener('change', handleAppState);
    return () => {
      appSub.remove();
    };
  }, [user, logout, recordActivity]);

  const loginWithGoogle = useCallback(async () => {
    setAuthError('');
    setSessionExpired(false);

    const missing = validateEnv();
    if (missing.length > 0) {
      setAuthError(`Missing env vars: ${missing.join(', ')}`);
      return;
    }

    setAuthLoading(true);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        setAuthLoading(false);
        return;
      }

      const idToken = response.data.idToken;
      if (!idToken) {
        throw new Error('Google Sign-In did not return an ID token.');
      }

      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });

      if (error) {
        throw error;
      }

      // Verify RLS access right away so unauthorized accounts show a clear message
      const { error: probeError } = await supabase
        .from('vehicle_docs')
        .select('id')
        .limit(1);

      if (probeError) {
            await GoogleSignin.signOut().catch(() => {});
            await supabase.auth.signOut();
            throw new Error(
              `Access denied for ${data.user?.email || 'this account'}: ${probeError.message}`
            );
          }

      recordActivity();
    } catch (err: any) {
      if (isErrorWithCode(err)) {
        if (err.code === statusCodes.SIGN_IN_CANCELLED) {
          setAuthError('');
        } else if (err.code === statusCodes.IN_PROGRESS) {
          setAuthError('Sign-in already in progress.');
        } else if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
          setAuthError('Google Play Services unavailable on this device.');
        } else {
          setAuthError(err.message || `Google Sign-In error (${err.code}).`);
        }
      } else {
        setAuthError(err?.message || 'Google Sign-In failed.');
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        authLoading,
        authError,
        sessionExpired,
        loginWithGoogle,
        logout,
        recordActivity,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}