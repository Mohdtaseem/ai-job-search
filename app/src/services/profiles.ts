import { supabase } from './supabase';
import type { Profile } from '@/types';

export const profileApi = {
  async get(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      const { data: user } = await supabase.auth.getUser();
      return createProfileRow(userId, user.user?.email ?? '');
    }
    return data;
  },

  async update(
    userId: string,
    updates: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>,
  ): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },
};

async function createProfileRow(userId: string, email: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .insert({ id: userId, email })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}
