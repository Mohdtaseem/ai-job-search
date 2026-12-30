import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  BriefcaseBusiness,
  CalendarClock,
  FileText,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { applicationsApi, interviewsApi, jobsApi, savedJobsApi } from '@/services/jobs';
import { profileApi } from '@/services/profiles';
import type { Application, Interview, Job, Profile } from '@/types';
import { formatDate, formatSalary } from '@/lib/utils';

interface DashboardStats {
  applications: number;
  savedJobs: number;
  upcomingInterviews: number;
  profileCompletion: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentApplications, setRecentApplications] = useState<Application[]>([]);
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [profileData, applicationData, savedData, interviewData] = await Promise.all([
          profileApi.get(userId as string),
          applicationsApi.list(userId as string),
          savedJobsApi.list(userId as string),
          interviewsApi.upcoming(userId as string),
        ]);

        const completion = profileData ? computeProfileCompletion(profileData) : 0;

        if (cancelled) return;
        setProfile(profileData);
        setStats({
          applications: applicationData.length,
          savedJobs: savedData.length,
          upcomingInterviews: interviewData.length,
          profileCompletion: completion,
        });
        setRecentApplications(applicationData.slice(0, 5));
        setRecommendedJobs([]);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) {
    return <Spinner fullPage label="Loading dashboard…" />;
  }

  if (error) {
    return (
      <AlertMessage variant="error">
        {error} — try refreshing the page.
      </AlertMessage>
    );
  }

  const firstName = (profile?.full_name || '').split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back, {firstName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s where your job search stands today.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <Link to="/resumes">
              <FileText className="h-4 w-4" aria-hidden />
              Upload resume
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/jobs">
              <Briefcase className="h-4 w-4" aria-hidden />
              Find jobs
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<BriefcaseBusiness className="h-4 w-4" aria-hidden />}
          label="Total applications"
          value={stats ? String(stats.applications) : '—'}
          to="/applications"
          linkLabel="View applications"
        />
        <StatCard
          icon={<Briefcase className="h-4 w-4" aria-hidden />}
          label="Saved jobs"
          value={stats ? String(stats.savedJobs) : '—'}
          to="/saved-jobs"
          linkLabel="View saved jobs"
        />
        <StatCard
          icon={<CalendarClock className="h-4 w-4" aria-hidden />}
          label="Upcoming interviews"
          value={stats ? String(stats.upcomingInterviews) : '—'}
          to="/interview-prep"
          linkLabel="View interviews"
        />
        <StatCard
          icon={<UserRound className="h-4 w-4" aria-hidden />}
          label="Profile completion"
          value={stats ? `${stats.profileCompletion}%` : '—'}
          to="/profile"
          linkLabel="Complete profile"
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent applications</CardTitle>
            <CardDescription>Your five most recently updated applications.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/applications">
              View all
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentApplications.length === 0 ? (
            <EmptyState
              icon={<BriefcaseBusiness aria-hidden />}
              title="No applications yet"
              description="When you apply to jobs, they'll appear here so you can track progress."
              action={
                <Button asChild size="sm">
                  <Link to="/jobs">Browse jobs</Link>
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Job</th>
                    <th className="pb-2 pr-4 font-medium">Company</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 font-medium">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApplications.map((application) => (
                    <tr key={application.id} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium">{application.job?.title ?? '—'}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {application.job?.company ?? '—'}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={application.status} />
                      </td>
                      <td className="py-3 text-muted-foreground">
                        {formatDate(application.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden />
              Recommended jobs
            </CardTitle>
            <CardDescription>AI-powered matches based on your profile.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/jobs">
              Browse all
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recommendedJobs.length === 0 ? (
            <EmptyState
              icon={<Sparkles aria-hidden />}
              title="No recommendations yet"
              description={
                profile && profile.professional_title
                  ? 'AI job matching will appear here once it is enabled in a upcoming release. Browse the job catalog in the meantime.'
                  : 'Add a professional title to your profile so matching can find relevant roles once AI recommendations are enabled.'
              }
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/profile">Update profile</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {recommendedJobs.map((job) => (
                <li key={job.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">{job.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {job.company} · {job.location ?? 'Anywhere'}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatSalary(job.salary_min, job.salary_max)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function computeProfileCompletion(profile: Profile): number {
  const fields = [
    profile.full_name,
    profile.email,
    profile.phone,
    profile.location,
    profile.professional_title,
    profile.summary,
  ];
  const filled = fields.filter((value) => value && value.trim().length > 0).length;
  return Math.round((filled / fields.length) * 100);
}

function StatCard(props: {
  icon: React.ReactNode;
  label: string;
  value: string;
  to: string;
  linkLabel: string;
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground">{props.label}</p>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
            {props.icon}
          </span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight">{props.value}</p>
        <Link
          to={props.to}
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          {props.linkLabel}
          <ArrowRight className="h-3 w-3" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}

const statusStyles: Record<string, string> = {
  saved: 'bg-muted text-muted-foreground',
  applied: 'bg-primary/10 text-primary',
  screening: 'bg-warning/10 text-warning',
  interviewing: 'bg-warning/10 text-warning',
  offer: 'bg-success/10 text-success',
  rejected: 'bg-destructive/10 text-destructive',
  withdrawn: 'bg-muted text-muted-foreground',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusStyles[status] ?? 'bg-muted text-muted-foreground'}`}
    >
      {status}
    </span>
  );
}
