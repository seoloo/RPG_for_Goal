import type { SupabaseClient } from '@supabase/supabase-js';
import { ApiError } from '../errors';

/** Email one-time code login: works the same on phone and PC, no deep links needed. */
export function createAuthRepository(sb: SupabaseClient) {
  return {
    async sendCode(email: string): Promise<void> {
      const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) throw new ApiError(error.message, error.code, error);
    },

    /**
     * Verifies the code, then locks the game timezone on first login.
     * The timezone can never change afterwards (it moves the day boundary).
     */
    async verifyCode(email: string, token: string, timezone: string): Promise<void> {
      const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
      if (error) throw new ApiError(error.message, error.code, error);
      const init = await sb.rpc('init_profile', { p_timezone: timezone });
      if (init.error && init.error.code !== '42501') {
        throw new ApiError(init.error.message, init.error.code, init.error);
      }
    },

    async signOut(): Promise<void> {
      await sb.auth.signOut();
    },

    async isSignedIn(): Promise<boolean> {
      const { data } = await sb.auth.getSession();
      return data.session !== null;
    },

    onChange(listener: (signedIn: boolean) => void): () => void {
      const { data } = sb.auth.onAuthStateChange((_event, session) => listener(session !== null));
      return () => data.subscription.unsubscribe();
    },
  };
}
