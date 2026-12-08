import type { SupabaseClient, User } from '@supabase/supabase-js';

export class AccountService {
  constructor(private sb: SupabaseClient) {}

  async currentUser(): Promise<User | null> {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user ?? null;
  }

  /** Every device gets an anonymous account so sync works without sign-up. */
  async ensureSignedIn(): Promise<User> {
    const existing = await this.currentUser();
    if (existing) return existing;
    const { data, error } = await this.sb.auth.signInAnonymously();
    if (error || !data.user) throw error ?? new Error('anonymous sign-in failed');
    return data.user;
  }

  /** Link the anonymous account to an email (keeps progress), via a one-time link. */
  async linkEmail(email: string): Promise<void> {
    const { error } = await this.sb.auth.updateUser({ email });
    if (error) throw error;
  }

  async signInWithEmail(email: string): Promise<void> {
    const { error } = await this.sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }

  async getDisplayName(): Promise<string | null> {
    const user = await this.currentUser();
    if (!user) return null;
    const { data } = await this.sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
    return (data?.display_name as string | undefined) ?? null;
  }

  async setDisplayName(name: string): Promise<void> {
    const user = await this.ensureSignedIn();
    const { error } = await this.sb.from('profiles').upsert({ id: user.id, display_name: name.trim().slice(0, 40) });
    if (error) throw error;
  }
}
