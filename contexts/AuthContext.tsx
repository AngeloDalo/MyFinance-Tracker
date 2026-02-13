import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface UserProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  theme: 'dark' | 'light';
  inactivity_timeout: number;
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<{ error: Error | null }>;
  resetPassword: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<{ error: Error | null }>;
  deleteAccount: () => Promise<{ error: Error | null }>;
  uploadAvatar: (file: File) => Promise<{ url: string | null; error: Error | null }>;
  deleteAvatar: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch user profile from database (create if not exists)
  const fetchProfile = useCallback(async (userId: string) => {
    try {
      // First try to fetch existing profile
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        // If profile doesn't exist (PGRST116), create it
        if (error.code === 'PGRST116') {
          const { data: userData } = await supabase.auth.getUser();
          const { data: newProfile, error: insertError } = await supabase
            .from('profiles')
            .insert({
              id: userId,
              email: userData?.user?.email,
              full_name: userData?.user?.user_metadata?.full_name || null,
              theme: 'dark',
              inactivity_timeout: 20,
            })
            .select()
            .single();

          if (insertError) {
            console.error('Error creating profile:', insertError);
            return null;
          }

          return newProfile as UserProfile;
        }

        console.error('Error fetching profile:', error);
        return null;
      }

      return data as UserProfile;
    } catch (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
  }, []);

  // Initialize auth state
  useEffect(() => {
    let isMounted = true;
    let hasResolved = false;

    const resolveAuth = async (newSession: Session | null) => {
      if (!isMounted) return;

      hasResolved = true;
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        try {
          const userProfile = await fetchProfile(newSession.user.id);
          if (isMounted) setProfile(userProfile);
        } catch (profileError) {
          console.error('[Auth] Profile fetch error:', profileError);
        }
      } else {
        setProfile(null);
      }

      if (isMounted) setLoading(false);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        await resolveAuth(newSession);
      }
    );

    // Backup: use getSession if onAuthStateChange is slow
    const initFromGetSession = async () => {
      try {
        const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
        if (!isMounted || hasResolved) return;

        if (sessionError) {
          console.error('[Auth] Session error:', sessionError);
          setLoading(false);
          return;
        }

        if (currentSession) {
          await resolveAuth(currentSession);
        }
      } catch (error) {
        console.error('[Auth] Error in getSession:', error);
        if (!hasResolved && isMounted) setLoading(false);
      }
    };

    initFromGetSession();

    // Fallback timeout - 3 seconds for fast mobile feedback
    const timeoutId = setTimeout(() => {
      if (isMounted && !hasResolved) {
        console.warn('[Auth] TIMEOUT - no auth state received, forcing load');
        setLoading(false);
      }
    }, 3000);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  // Handle app returning from background: refresh session + reload data
  useEffect(() => {
    let hiddenAt = 0;

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }

      // App became visible again
      const awayMs = Date.now() - hiddenAt;

      // If away for more than 30 seconds, refresh the session
      if (awayMs > 30_000) {
        console.log(`[Auth] App resumed after ${Math.round(awayMs / 1000)}s, refreshing session...`);
        try {
          const { data: { session: refreshedSession }, error } = await supabase.auth.getSession();

          if (error || !refreshedSession) {
            console.warn('[Auth] Session expired or error on resume, signing out');
            setUser(null);
            setSession(null);
            setProfile(null);
            return;
          }

          setSession(refreshedSession);
          setUser(refreshedSession.user);

          // Also refresh the profile in case it changed
          const userProfile = await fetchProfile(refreshedSession.user.id);
          setProfile(userProfile);
        } catch (err) {
          console.error('[Auth] Error refreshing session on resume:', err);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [fetchProfile]);

  // Sign up new user
  const signUp = async (email: string, password: string, fullName: string) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        return { error };
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Sign in existing user
  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error };
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Sign out
  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      // Always clear local state, even if Supabase call fails
      setUser(null);
      setProfile(null);
      setSession(null);
    }
  };

  // Update user profile
  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) {
      return { error: new Error('No user logged in') };
    }

    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id);

      if (error) {
        return { error };
      }

      // Refresh profile
      const updatedProfile = await fetchProfile(user.id);
      setProfile(updatedProfile);

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Reset password
  const resetPassword = async (email: string) => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        return { error };
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Update password (requires current password verification)
  const updatePassword = async (currentPassword: string, newPassword: string) => {
    if (!user?.email) {
      return { error: new Error('Nessun utente connesso') };
    }

    try {
      // Verify current password using a separate Supabase client to avoid session update
      const { createClient } = await import('@supabase/supabase-js');
      const tempClient = createClient(
        import.meta.env.VITE_SUPABASE_URL,
        import.meta.env.VITE_SUPABASE_ANON_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } }
      );

      const { error: verifyError } = await tempClient.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });

      if (verifyError) {
        return { error: new Error('Password attuale non corretta') };
      }

      // If verification succeeded, update the password with the main client
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });

      if (updateError) {
        return { error: updateError };
      }

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Delete account
  const deleteAccount = async () => {
    if (!user) {
      return { error: new Error('Nessun utente connesso') };
    }

    try {
      // First delete avatar from storage if exists
      if (profile?.avatar_url) {
        const avatarPath = `${user.id}/avatar`;
        await supabase.storage.from('avatars').remove([avatarPath]);
      }

      // Call RPC function to delete user account
      // This requires a database function with SECURITY DEFINER
      const { error } = await supabase.rpc('delete_user_account');

      if (error) {
        return { error };
      }

      // Sign out locally
      await signOut();

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  // Upload avatar
  const uploadAvatar = async (file: File) => {
    if (!user) {
      return { url: null, error: new Error('Nessun utente connesso') };
    }

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${user.id}/avatar.${fileExt}`;

      // Upload to storage (upsert to replace existing)
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });

      if (uploadError) {
        return { url: null, error: uploadError };
      }

      // Get public URL
      const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
      const avatarUrl = `${data.publicUrl}?t=${Date.now()}`; // Add timestamp to bust cache

      // Update profile with new avatar URL
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', user.id);

      if (profileError) {
        return { url: null, error: profileError };
      }

      // Refresh profile
      const updatedProfile = await fetchProfile(user.id);
      setProfile(updatedProfile);

      return { url: avatarUrl, error: null };
    } catch (error) {
      return { url: null, error: error as Error };
    }
  };

  // Delete avatar
  const deleteAvatar = async () => {
    if (!user) {
      return { error: new Error('Nessun utente connesso') };
    }

    try {
      // List all files in user's avatar folder
      const { data: files } = await supabase.storage
        .from('avatars')
        .list(user.id);

      if (files && files.length > 0) {
        const filesToDelete = files.map((f) => `${user.id}/${f.name}`);
        await supabase.storage.from('avatars').remove(filesToDelete);
      }

      // Update profile to remove avatar URL
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', user.id);

      if (profileError) {
        return { error: profileError };
      }

      // Refresh profile
      const updatedProfile = await fetchProfile(user.id);
      setProfile(updatedProfile);

      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const value = {
    user,
    profile,
    session,
    loading,
    signUp,
    signIn,
    signOut,
    updateProfile,
    resetPassword,
    updatePassword,
    deleteAccount,
    uploadAvatar,
    deleteAvatar,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
