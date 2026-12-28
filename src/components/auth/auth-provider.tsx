'use client';

import * as React from 'react';
import type { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  getSyncStatus,
  hydrateFromSupabase,
  setCloudSyncEnabled,
  subscribeSyncStatus,
  subscribeToSupabaseRealtime,
  unsubscribeSupabaseRealtime,
} from '@/lib/supabase/sync';
import type { SyncStatusInfo } from '@/lib/supabase/types';

interface AuthContextValue {
  user: SupabaseUser | null;
  session: Session | null;
  isAdmin: boolean;
  isConfigured: boolean;
  loading: boolean;
  syncStatus: SyncStatusInfo;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshSync: () => Promise<boolean>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<SupabaseUser | null>(null);
  const [session, setSession] = React.useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [syncStatus, setSyncStatus] = React.useState<SyncStatusInfo>(getSyncStatus());
  const isConfigured = isSupabaseConfigured();

  const checkAdminAndHydrate = React.useCallback(async (sess: Session | null) => {
    const supabase = getSupabaseClient();
    if (!supabase || !sess?.user) {
      setIsAdmin(false);
      unsubscribeSupabaseRealtime();
      setCloudSyncEnabled(false, null, false);
      return false;
    }

    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', sess.user.id)
      .eq('role', 'admin')
      .maybeSingle();

    const admin = Boolean(data);
    setIsAdmin(admin);
    setCloudSyncEnabled(admin, sess.user.email || null, admin);

    if (admin) {
      const ok = await hydrateFromSupabase();
      if (ok) {
        subscribeToSupabaseRealtime();
      }
    } else {
      unsubscribeSupabaseRealtime();
    }
    return admin;
  }, []);

  React.useEffect(() => {
    const unsubscribeStatus = subscribeSyncStatus(setSyncStatus);
    const supabase = getSupabaseClient();

    if (!supabase) {
      setLoading(false);
      return unsubscribeStatus;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        await checkAdminAndHydrate(initialSession);
      } else {
        setCloudSyncEnabled(false, null, false);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      // Evita deadlock dentro do callback do auth
      setTimeout(() => {
        void checkAdminAndHydrate(nextSession);
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
      unsubscribeSupabaseRealtime();
      unsubscribeStatus();
    };
  }, [checkAdminAndHydrate]);

  const signIn = React.useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { ok: false, error: 'Supabase não está configurado.' };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    setSession(data.session);
    setUser(data.user);
    return { ok: true };
  }, []);

  const signOut = React.useCallback(async () => {
    const supabase = getSupabaseClient();
    unsubscribeSupabaseRealtime();
    setCloudSyncEnabled(false, null, false);
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setIsAdmin(false);
  }, []);

  const refreshSync = React.useCallback(async () => {
    return hydrateFromSupabase();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAdmin,
        isConfigured,
        loading,
        syncStatus,
        signIn,
        signOut,
        refreshSync,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de <AuthProvider>.');
  }
  return ctx;
}

