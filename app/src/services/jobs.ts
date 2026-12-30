import { supabase } from './supabase';
import type {
  Application,
  ApplicationStatus,
  Interview,
  Job,
  ProficiencyLevel,
  SavedJob,
  Skill,
} from '@/types';

export const jobsApi = {
  async search(params: {
    query?: string;
    location?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ jobs: Job[]; count: number }> {
    let query = supabase
      .from('jobs')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (params.query) {
      const term = `%${params.query.replace(/[%_]/g, '\\$&')}%`;
      query = query.or(`title.ilike.${term},company.ilike.${term}`);
    }
    if (params.location) {
      query = query.ilike('location', `%${params.location}%`);
    }

    query = query.range(
      params.offset ?? 0,
      (params.offset ?? 0) + (params.limit ?? 20) - 1,
    );

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);
    return { jobs: data, count: count ?? 0 };
  },

  async getById(id: string): Promise<Job | null> {
    const { data, error } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },
};

export const savedJobsApi = {
  async list(userId: string): Promise<SavedJob[]> {
    const { data, error } = await supabase
      .from('saved_jobs')
      .select('*, job:jobs(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  },

  async save(userId: string, jobId: string): Promise<void> {
    const { error } = await supabase.from('saved_jobs').upsert(
      { user_id: userId, job_id: jobId },
      { onConflict: 'user_id,job_id', ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
  },

  async unsave(userId: string, jobId: string): Promise<void> {
    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .eq('user_id', userId)
      .eq('job_id', jobId);
    if (error) throw new Error(error.message);
  },
};

export const applicationsApi = {
  async list(userId: string): Promise<Application[]> {
    const { data, error } = await supabase
      .from('applications')
      .select('*, job:jobs(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  },

  async recent(userId: string, limit = 5): Promise<Application[]> {
    const { data, error } = await supabase
      .from('applications')
      .select('*, job:jobs(*)')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data;
  },

  async apply(userId: string, jobId: string, notes?: string): Promise<Application> {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('applications')
      .upsert(
        {
          user_id: userId,
          job_id: jobId,
          status: 'applied' as ApplicationStatus,
          applied_at: now,
          ...(notes !== undefined ? { notes } : {}),
        },
        { onConflict: 'user_id,job_id' },
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async updateStatus(
    userId: string,
    applicationId: string,
    status: ApplicationStatus,
    notes?: string,
  ): Promise<Application> {
    const updates: Record<string, unknown> = { status };
    if (status === 'applied' && notes === undefined) {
      updates.applied_at = new Date().toISOString();
    }
    if (notes !== undefined) updates.notes = notes;
    const { data, error } = await supabase
      .from('applications')
      .update(updates)
      .eq('id', applicationId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async remove(userId: string, applicationId: string): Promise<void> {
    const { error } = await supabase
      .from('applications')
      .delete()
      .eq('id', applicationId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  },
};

export const skillsApi = {
  async list(userId: string): Promise<Skill[]> {
    const { data, error } = await supabase
      .from('skills')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  },

  async add(userId: string, skillName: string, proficiency: ProficiencyLevel): Promise<Skill> {
    const { data, error } = await supabase
      .from('skills')
      .insert({ user_id: userId, skill_name: skillName, proficiency_level: proficiency })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async remove(userId: string, skillId: string): Promise<void> {
    const { error } = await supabase.from('skills').delete().eq('id', skillId).eq('user_id', userId);
    if (error) throw new Error(error.message);
  },
};

export const interviewsApi = {
  async list(userId: string): Promise<Interview[]> {
    const { data, error } = await supabase
      .from('interviews')
      .select('*, job:jobs(*)')
      .eq('user_id', userId)
      .order('interview_date', { ascending: true });
    if (error) throw new Error(error.message);
    return data;
  },

  async upcoming(userId: string, limit = 5): Promise<Interview[]> {
    const { data, error } = await supabase
      .from('interviews')
      .select('*, job:jobs(*)')
      .eq('user_id', userId)
      .eq('status', 'scheduled')
      .gte('interview_date', new Date().toISOString())
      .order('interview_date', { ascending: true })
      .limit(limit);
    if (error) throw new Error(error.message);
    return data;
  },

  async schedule(
    userId: string,
    jobId: string,
    interviewDate: string,
    notes?: string,
  ): Promise<Interview> {
    const { data, error } = await supabase
      .from('interviews')
      .insert({
        user_id: userId,
        job_id: jobId,
        interview_date: interviewDate,
        status: 'scheduled',
        ...(notes ? { notes } : {}),
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async updateStatus(
    userId: string,
    interviewId: string,
    status: Interview['status'],
  ): Promise<Interview> {
    const { data, error } = await supabase
      .from('interviews')
      .update({ status })
      .eq('id', interviewId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },
};
