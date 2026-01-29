import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { Vendor } from '../types';

export type TenantRow = {
  id: string;
  name: string;
  logo: string;
};

export type ProfileRow = {
  id: string;
  tenant_id: string | null;
  display_name: string | null;
  role: string | null;
};

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  tenant: TenantRow | null;
  vendor: Vendor | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, displayName: string, tenantId: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [tenant, setTenant] = useState<TenantRow | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfileAndTenant = async (userId: string) => {
    const { data: profileData, error: profileError } = await supabase
      .from('profiles')
      .select('id, tenant_id, display_name, role')
      .eq('id', userId)
      .single();

    if (profileError || !profileData) {
      setProfile(null);
      setTenant(null);
      return;
    }

    setProfile(profileData as ProfileRow);

    const tid = profileData.tenant_id;
    if (!tid) {
      setTenant(null);
      return;
    }

    const { data: tenantData, error: tenantError } = await supabase
      .from('tenants')
      .select('id, name, logo')
      .eq('id', tid)
      .single();

    if (tenantError || !tenantData) {
      setTenant(null);
      return;
    }
    setTenant(tenantData as TenantRow);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        fetchProfileAndTenant(s.user.id);
      } else {
        setProfile(null);
        setTenant(null);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        fetchProfileAndTenant(s.user.id);
      } else {
        setProfile(null);
        setTenant(null);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ?? null };
  };

  const signUp = async (
    email: string,
    password: string,
    displayName: string,
    tenantId: string
  ) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
          tenant_id: tenantId,
        },
      },
    });
    return { error: error ?? null };
  };

  const signOut = async () => {
    try {
      // Use local sign-out to avoid CORS/network issues with global logout.
      // This clears the browser session immediately (sufficient for this SPA).
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      // If API call fails (e.g., CORS), still clear local state
      console.warn('Sign out API call failed, clearing local session:', err);
    } finally {
      // Always clear local session state, even if API call failed
      setSession(null);
      setUser(null);
      setProfile(null);
      setTenant(null);
    }
  };

  const vendor: Vendor | null =
    tenant && profile
      ? {
          id: tenant.id,
          name: tenant.name,
          logo: tenant.logo,
        }
      : null;

  const value: AuthContextValue = {
    session,
    user,
    profile,
    tenant,
    vendor,
    loading,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
