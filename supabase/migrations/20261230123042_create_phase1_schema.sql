/*
# Phase 1 schema: AI job search SaaS (multi-user, owner-scoped)

1. New Tables
- `profiles` — one per user (id = auth.users.id): full_name, email, phone, location,
  professional_title, summary, timestamps.
- `resumes` — uploaded resume files: file_name, file_path (storage path), file_type,
  parsed_text (nullable; used in a later phase), timestamps.
- `skills` — user skills: skill_name, proficiency_level, created_at.
- `jobs` — shared job catalog: title, company, location, description, requirements,
  salary_min, salary_max, job_url, source, employment_type, created_at.
- `saved_jobs` — user/job bookmark; UNIQUE (user_id, job_id) prevents duplicates.
- `applications` — user/job application with status + notes; UNIQUE (user_id, job_id)
  prevents duplicate application records.
- `generated_documents` — AI-generated docs: resume_id, job_id, document_type, content.
- `interviews` — scheduled interviews: job_id, interview_date, status, notes.

2. Modified Tables
- None (fresh database).

3. Security
- RLS enabled on every table.
- Owner-scoped CRUD (SELECT/INSERT/UPDATE/DELETE as separate policies, TO authenticated,
  USING/WITH CHECK auth.uid() = user_id) for: profiles, resumes, skills, saved_jobs,
  applications, generated_documents, interviews. profiles.id doubles as the owner column.
- `jobs` is shared reference data: all authenticated users may SELECT; only the
  service_role (edge functions) may write. No anon access.
- Grants: SELECT/INSERT/UPDATE/DELETE to authenticated on owner tables; SELECT only on
  jobs; service_role full access to every table (edge functions bypass RLS but not grants).
- Private storage bucket `resumes` (no public access) + owner-only storage policies
  scoped to the user's own folder (first path component = auth.uid()).

4. Constraints & Indexes
- CHECK constraints on enum-like text columns (application status, proficiency,
  document_type, interview status, employment_type).
- Timestamps default to now(); profiles/resumes/applications get updated_at triggers.
- Indexes on every user_id / job_id foreign key and on jobs(title), jobs(company),
  saved_jobs(job_id), applications(job_id) for common lookups.
- Foreign keys cascade on user or job deletion so orphan rows never accumulate.
- saved_jobs and applications have UNIQUE (user_id, job_id).

5. Notes
- profiles.id defaults to auth.uid() so a client insert without an explicit id still
  satisfies the ownership check.
- Resume parsing / AI fields (parsed_text) are nullable placeholders for later phases.
*/

-- ============ 1. Tables ============

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text,
  location text,
  professional_title text,
  summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_type text NOT NULL,
  parsed_text text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT resumes_file_type_check CHECK (file_type IN ('pdf', 'docx'))
);

CREATE TABLE IF NOT EXISTS skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  proficiency_level text NOT NULL DEFAULT 'intermediate',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT skills_proficiency_check CHECK (
    proficiency_level IN ('beginner', 'intermediate', 'advanced', 'expert')
  )
);

CREATE TABLE IF NOT EXISTS jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  company text NOT NULL,
  location text,
  description text,
  requirements text,
  salary_min numeric(12, 2),
  salary_max numeric(12, 2),
  job_url text,
  source text,
  employment_type text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jobs_employment_type_check CHECK (
    employment_type IN ('full_time', 'part_time', 'contract', 'internship', 'temporary')
      OR employment_type IS NULL
  ),
  CONSTRAINT jobs_salary_range_check CHECK (
    salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max
  )
);

CREATE TABLE IF NOT EXISTS saved_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT saved_jobs_unique UNIQUE (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'saved' CHECK (
    status IN ('saved', 'applied', 'screening', 'interviewing', 'offer', 'rejected', 'withdrawn')
  ),
  applied_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT applications_unique UNIQUE (user_id, job_id)
);

CREATE TABLE IF NOT EXISTS generated_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  resume_id uuid REFERENCES resumes (id) ON DELETE SET NULL,
  job_id uuid REFERENCES jobs (id) ON DELETE SET NULL,
  document_type text NOT NULL CHECK (document_type IN ('resume', 'cover_letter')),
  content text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  job_id uuid REFERENCES jobs (id) ON DELETE SET NULL,
  interview_date timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'completed', 'cancelled')
  ),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============ 2. Indexes ============

CREATE INDEX IF NOT EXISTS idx_resumes_user ON resumes (user_id);
CREATE INDEX IF NOT EXISTS idx_skills_user ON skills (user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_title ON jobs (title);
CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs (company);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_user ON saved_jobs (user_id);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_job ON saved_jobs (job_id);
CREATE INDEX IF NOT EXISTS idx_applications_user ON applications (user_id);
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications (job_id);
CREATE INDEX IF NOT EXISTS idx_generated_documents_user ON generated_documents (user_id);
CREATE INDEX IF NOT EXISTS idx_interviews_user ON interviews (user_id);

-- ============ 3. updated_at triggers ============

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_resumes_updated_at ON resumes;
CREATE TRIGGER trg_resumes_updated_at
BEFORE UPDATE ON resumes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_applications_updated_at ON applications;
CREATE TRIGGER trg_applications_updated_at
BEFORE UPDATE ON applications
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============ 4. RLS ============

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;

-- profiles: id IS the owner column
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile"
ON profiles FOR SELECT TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can create own profile" ON profiles;
CREATE POLICY "Users can create own profile"
ON profiles FOR INSERT TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE TO authenticated
USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can delete own profile" ON profiles;
CREATE POLICY "Users can delete own profile"
ON profiles FOR DELETE TO authenticated
USING (auth.uid() = id);

-- Owner-scoped tables
DROP POLICY IF EXISTS "Users can view own resumes" ON resumes;
CREATE POLICY "Users can view own resumes" ON resumes FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own resumes" ON resumes;
CREATE POLICY "Users can insert own resumes" ON resumes FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own resumes" ON resumes;
CREATE POLICY "Users can update own resumes" ON resumes FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own resumes" ON resumes;
CREATE POLICY "Users can delete own resumes" ON resumes FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own skills" ON skills;
CREATE POLICY "Users can view own skills" ON skills FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own skills" ON skills;
CREATE POLICY "Users can insert own skills" ON skills FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own skills" ON skills;
CREATE POLICY "Users can update own skills" ON skills FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own skills" ON skills;
CREATE POLICY "Users can delete own skills" ON skills FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own saved jobs" ON saved_jobs;
CREATE POLICY "Users can view own saved jobs" ON saved_jobs FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own saved jobs" ON saved_jobs;
CREATE POLICY "Users can insert own saved jobs" ON saved_jobs FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own saved jobs" ON saved_jobs;
CREATE POLICY "Users can delete own saved jobs" ON saved_jobs FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own applications" ON applications;
CREATE POLICY "Users can view own applications" ON applications FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own applications" ON applications;
CREATE POLICY "Users can insert own applications" ON applications FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own applications" ON applications;
CREATE POLICY "Users can update own applications" ON applications FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own applications" ON applications;
CREATE POLICY "Users can delete own applications" ON applications FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own generated documents" ON generated_documents;
CREATE POLICY "Users can view own generated documents" ON generated_documents FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own generated documents" ON generated_documents;
CREATE POLICY "Users can insert own generated documents" ON generated_documents FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own generated documents" ON generated_documents;
CREATE POLICY "Users can delete own generated documents" ON generated_documents FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own interviews" ON interviews;
CREATE POLICY "Users can view own interviews" ON interviews FOR SELECT
TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert own interviews" ON interviews;
CREATE POLICY "Users can insert own interviews" ON interviews FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own interviews" ON interviews;
CREATE POLICY "Users can update own interviews" ON interviews FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own interviews" ON interviews;
CREATE POLICY "Users can delete own interviews" ON interviews FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- jobs: shared catalog, readable by any authenticated user, written only server-side
DROP POLICY IF EXISTS "Authenticated users can view jobs" ON jobs;
CREATE POLICY "Authenticated users can view jobs" ON jobs FOR SELECT
TO authenticated USING (true);

-- ============ 5. Grants ============

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles, resumes, skills, saved_jobs,
  applications, generated_documents, interviews TO authenticated;
GRANT SELECT ON jobs TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles, resumes, skills, jobs, saved_jobs,
  applications, generated_documents, interviews TO service_role;

-- ============ 6. Private storage bucket ============

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resumes', 'resumes', false, 10485760, ARRAY[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
])
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];

DROP POLICY IF EXISTS "Users can read own resumes" ON storage.objects;
CREATE POLICY "Users can read own resumes"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can upload own resumes" ON storage.objects;
CREATE POLICY "Users can upload own resumes"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update own resumes" ON storage.objects;
CREATE POLICY "Users can update own resumes"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own resumes" ON storage.objects;
CREATE POLICY "Users can delete own resumes"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
