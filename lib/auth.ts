import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Complete any active web browser auth sessions on native platforms
WebBrowser.maybeCompleteAuthSession();

/**
 * Parses query params or hash fragments from OAuth redirect URLs
 */
export const parseAuthUrl = (url: string): Record<string, string> => {
  const params: Record<string, string> = {};

  if (!url) return params;

  // 1. Extract from query parameters (?code=... or ?access_token=...)
  if (url.includes('?')) {
    const queryPart = url.split('?')[1].split('#')[0];
    const searchParams = new URLSearchParams(queryPart);
    searchParams.forEach((val, key) => {
      params[key] = val;
    });
  }

  // 2. Extract from hash fragments (#access_token=...&refresh_token=...)
  if (url.includes('#')) {
    const hashPart = url.split('#')[1];
    const hashParams = new URLSearchParams(hashPart);
    hashParams.forEach((val, key) => {
      params[key] = val;
    });
  }

  return params;
};

/**
 * Ensures user profile in public.profiles exists and contains Google metadata (name, avatar)
 */
export const syncUserProfile = async () => {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .eq('id', user.id)
      .maybeSingle();

    const meta = user.user_metadata || {};
    const googleName =
      meta.full_name ||
      meta.name ||
      meta.username ||
      user.email?.split('@')[0] ||
      'Përdorues';
    const googleAvatar = meta.avatar_url || meta.picture || null;

    if (!existingProfile) {
      await supabase.from('profiles').insert({
        id: user.id,
        display_name: googleName,
        avatar_url: googleAvatar,
      });
    } else if (!existingProfile.display_name) {
      await supabase
        .from('profiles')
        .update({
          display_name: googleName,
          avatar_url: existingProfile.avatar_url || googleAvatar,
        })
        .eq('id', user.id);
    }
  } catch (err) {
    console.warn('Profile sync after OAuth warning:', err);
  }
};

/**
 * Generates the appropriate redirect URI for auth operations across platforms
 */
export const getAuthRedirectUri = (path = ''): string => {
  if (Platform.OS === 'web') {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return path ? `${origin}${path.startsWith('/') ? path : `/${path}`}` : origin;
  }
  const isExpoGo =
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

  return isExpoGo
    ? (path ? makeRedirectUri({ path }) : makeRedirectUri())
    : (path ? makeRedirectUri({ scheme: 'localmarketplace', path }) : makeRedirectUri({ scheme: 'localmarketplace' }));
};

/**
 * Handles incoming deep link URL (e.g. from cold start or Linking event)
 */
export const handleAuthRedirectUrl = async (
  url: string
): Promise<{ success: boolean; isRecovery?: boolean }> => {
  if (!url) return { success: false };

  try {
    const params = parseAuthUrl(url);
    const isRecovery = params.type === 'recovery' || url.includes('type=recovery');

    if (params.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(params.code);
      if (!error) {
        await syncUserProfile();
        return { success: true, isRecovery };
      }
    } else if (params.access_token) {
      const { error } = await supabase.auth.setSession({
        access_token: params.access_token,
        refresh_token: params.refresh_token || '',
      });
      if (!error) {
        await syncUserProfile();
        return { success: true, isRecovery };
      }
    }
  } catch (e) {
    console.warn('Deep link auth processing error:', e);
  }

  return { success: false };
};

/**
 * Triggers Google OAuth sign-in flow for Expo React Native and Web
 */
export const signInWithGoogle = async (): Promise<{ success: boolean; canceled?: boolean; error?: string }> => {
  try {
    const isExpoGo =
      Constants.appOwnership === 'expo' ||
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

    const redirectTo = isExpoGo
      ? makeRedirectUri()
      : makeRedirectUri({ scheme: 'localmarketplace' });

    console.log('[Auth] Generated Redirect URI:', redirectTo, 'isExpoGo:', isExpoGo);

    // Web Platform Flow
    if (Platform.OS === 'web') {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
      });

      if (error) throw error;
      return { success: true };
    }

    // Native Mobile Flow (iOS & Android)
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      const msg = error.message || '';
      if (msg.toLowerCase().includes('provider is not enabled') || msg.toLowerCase().includes('unsupported provider')) {
        throw new Error(
          'Google Provider nuk është aktivizuar ende në Supabase Dashboard.\n\nShkoni te:\nSupabase Dashboard -> Authentication -> Providers -> Google dhe aktivizojeni.'
        );
      }
      throw error;
    }

    if (!data?.url) {
      throw new Error('Nuk u kthye asnjë URL nga Supabase për identifikim.');
    }

    // Open native browser overlay
    const authResponse = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

    if (authResponse.type === 'success' && authResponse.url) {
      const params = parseAuthUrl(authResponse.url);

      if (params.error || params.error_description) {
        throw new Error(params.error_description || params.error || 'Autorizimi me Google u refuzua.');
      }

      // Handle PKCE authorization code
      if (params.code) {
        const { error: codeError } = await supabase.auth.exchangeCodeForSession(params.code);
        if (codeError) throw codeError;
      }
      // Handle implicit access token
      else if (params.access_token) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token || '',
        });
        if (sessionError) throw sessionError;
      }

      await syncUserProfile();
      return { success: true };
    } else if (authResponse.type === 'cancel' || authResponse.type === 'dismiss') {
      return { success: false, canceled: true };
    }

    return { success: false, error: 'Identifikimi me Google nuk u përfundua.' };
  } catch (err: any) {
    console.error('Google Sign-In Error:', err);
    return {
      success: false,
      error: err?.message || 'Gabim gjatë identifikimit me Google.',
    };
  }
};
