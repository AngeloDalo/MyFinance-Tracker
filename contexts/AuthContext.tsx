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
    const startTime = Date.now();

    console.log('[Auth] ========== AUTH INITIALIZATION START ==========');
    console.log('[Auth] Time:', new Date().toISOString());

    // Check localStorage state at startup
    try {
      const authKey = localStorage.getItem('myfinance-auth');
      const priceUrl = localStorage.getItem('priceSheetUrl');
      console.log('[Auth] LocalStorage check:');
      console.log('  - myfinance-auth:', authKey ? 'present (' + authKey.length + ' chars)' : 'NOT FOUND');
      console.log('  - priceSheetUrl:', priceUrl ? 'present (' + priceUrl.length + ' chars)' : 'not set');
    } catch (e) {
      console.error('[Auth] Error reading localStorage:', e);
    }

    // Use onAuthStateChange as the primary method - it's more reliable
    // and fires on initial load as well
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        if (!isMounted) return;

        const elapsed = Date.now() - startTime;
        console.log(`[Auth] State change after ${elapsed}ms:`, event, newSession?.user?.email || 'no user');

        // Mark that we've received an auth state
        hasResolved = true;

        setSession(newSession);
        setUser(newSession?.user ?? null);

        if (newSession?.user) {
          try {
            const userProfile = await fetchProfile(newSession.user.id);
            if (isMounted) {
              setProfile(userProfile);
            }
          } catch (profileError) {
            console.error('[Auth] Profile fetch error:', profileError);
          }
        } else {
          setProfile(null);
        }

        if (isMounted) {
          console.log('[Auth] Setting loading=false (from onAuthStateChange)');
          setLoading(false);
        }
      }
    );

    // Also try getSession as a backup, but don't set loading=false
    // if onAuthStateChange hasn't fired yet - it might still be coming
    const initFromGetSession = async () => {
      try {
        console.log('[Auth] Calling getSession...');
        const { data: { session: currentSession }, error: sessionError } = await supabase.auth.getSession();
        const elapsed = Date.now() - startTime;
        console.log(`[Auth] getSession returned after ${elapsed}ms`);

        if (!isMounted) return;

        if (sessionError) {
          console.error('[Auth] Session error:', sessionError);
          // Only set loading false if onAuthStateChange hasn't resolved yet
          if (!hasResolved) {
            console.log('[Auth] Setting loading=false (from session error, no state change yet)');
            setLoading(false);
          }
          return;
        }

        console.log('[Auth] getSession result:', currentSession ? currentSession.user.email : 'no session');

        // If we have a session from getSession but onAuthStateChange hasn't fired,
        // update the state (this handles cases where onAuthStateChange is delayed)
        if (currentSession && !hasResolved) {
          console.log('[Auth] Using session from getSession (onAuthStateChange not fired yet)');
          setSession(currentSession);
          setUser(currentSession.user);

          try {
            const userProfile = await fetchProfile(currentSession.user.id);
            if (isMounted) {
              setProfile(userProfile);
            }
          } catch (profileError) {
            console.error('[Auth] Profile fetch error:', profileError);
          }

          if (isMounted) {
            console.log('[Auth] Setting loading=false (from getSession)');
            setLoading(false);
          }
        } else if (!currentSession && !hasResolved) {
          console.log('[Auth] No session from getSession, waiting for onAuthStateChange...');
        }
      } catch (error) {
        console.error('[Auth] Error in getSession:', error);
        if (!hasResolved && isMounted) {
          console.log('[Auth] Setting loading=false (from getSession error)');
          setLoading(false);
        }
      }
    };

    initFromGetSession();

    // Fallback timeout - only fires if both methods haven't resolved
    // Use 30 seconds instead of 5 to give more time for slow networks
    const timeoutId = setTimeout(() => {
      if (isMounted && !hasResolved) {
        const elapsed = Date.now() - startTime;
        console.warn(`[Auth] TIMEOUT after ${elapsed}ms - no auth state received`);
        console.log('[Auth] Setting loading=false (from timeout)');
        setLoading(false);
      }
    }, 30000);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      subscription.unsubscribe();
    };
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
