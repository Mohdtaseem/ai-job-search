import { supabase } from './supabase';
import type { Resume } from '@/types';

const BUCKET = 'resumes';
export const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES: Record<string, 'pdf' | 'docx'> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export function validateResumeFile(file: File): string | null {
  if (!ALLOWED_TYPES[file.type]) {
    return 'Only PDF and DOCX files are allowed.';
  }
  if (file.size > MAX_RESUME_SIZE_BYTES) {
    return 'File is too large. Maximum size is 10 MB.';
  }
  if (file.size === 0) {
    return 'File appears to be empty.';
  }
  return null;
}

export const resumeApi = {
  async list(userId: string): Promise<Resume[]> {
    const { data, error } = await supabase
      .from('resumes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data;
  },

  async upload(userId: string, file: File): Promise<Resume> {
    const validationError = validateResumeFile(file);
    if (validationError) throw new Error(validationError);

    const ext = ALLOWED_TYPES[file.type];
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const path = `${userId}/${crypto.randomUUID()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: false,
      });
    if (uploadError) throw new Error(uploadError.message);

    const { data, error } = await supabase
      .from('resumes')
      .insert({
        user_id: userId,
        file_name: file.name,
        file_path: path,
        file_type: ext,
      })
      .select()
      .single();
    if (error) {
      // Roll back the uploaded object so storage does not accumulate orphans.
      await supabase.storage.from(BUCKET).remove([path]);
      throw new Error(error.message);
    }
    return data;
  },

  async remove(resume: Resume): Promise<void> {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove([resume.file_path]);
    if (storageError) throw new Error(storageError.message);
    const { error } = await supabase.from('resumes').delete().eq('id', resume.id);
    if (error) throw new Error(error.message);
  },

  async createSignedUrl(resume: Resume): Promise<string> {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(resume.file_path, 300);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  },
};
