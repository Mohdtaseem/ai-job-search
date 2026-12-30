export type ApplicationStatus =
  | 'saved'
  | 'applied'
  | 'screening'
  | 'interviewing'
  | 'offer'
  | 'rejected'
  | 'withdrawn';

export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type EmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'internship'
  | 'temporary';

export type DocumentType = 'resume' | 'cover_letter';

export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  location: string | null;
  professional_title: string | null;
  summary: string | null;
  created_at: string;
  updated_at: string;
}

export interface Resume {
  id: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_type: 'pdf' | 'docx';
  parsed_text: string | null;
  created_at: string;
  updated_at: string;
}

export interface Skill {
  id: string;
  user_id: string;
  skill_name: string;
  proficiency_level: ProficiencyLevel;
  created_at: string;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  description: string | null;
  requirements: string | null;
  salary_min: number | null;
  salary_max: number | null;
  job_url: string | null;
  source: string | null;
  employment_type: EmploymentType | null;
  created_at: string;
}

export interface SavedJob {
  id: string;
  user_id: string;
  job_id: string;
  created_at: string;
  job?: Job;
}

export interface Application {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  applied_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  job?: Job;
}

export interface GeneratedDocument {
  id: string;
  user_id: string;
  resume_id: string | null;
  job_id: string | null;
  document_type: DocumentType;
  content: string;
  created_at: string;
}

export interface Interview {
  id: string;
  user_id: string;
  job_id: string | null;
  interview_date: string;
  status: InterviewStatus;
  notes: string | null;
  created_at: string;
  job?: Job;
}
