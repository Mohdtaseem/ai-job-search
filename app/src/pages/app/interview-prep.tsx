import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, CalendarClock, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { interviewsApi } from '@/services/jobs';
import type { Interview } from '@/types';
import { formatDate } from '@/lib/utils';

export default function InterviewPrepPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    interviewsApi
      .list(userId)
      .then((data) => {
        if (!cancelled) setInterviews(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load interviews.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleMark = async (interview: Interview, status: Interview['status']) => {
    if (!userId) return;
    setUpdatingId(interview.id);
    setError(null);
    try {
      const updated = await interviewsApi.updateStatus(userId, interview.id, status);
      setInterviews((current) =>
        current.map((i) => (i.id === interview.id ? { ...i, ...updated } : i)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update interview.');
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return <Spinner fullPage label="Loading interview prep…" />;

  const upcoming = interviews.filter(
    (i) => i.status === 'scheduled' && new Date(i.interview_date) >= new Date(),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview Prep"
        description="Your scheduled interviews and preparation plan."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/applications">View applications</Link>
          </Button>
        }
      />

      {error ? <AlertMessage variant="error">{error}</AlertMessage> : null}

      <Card>
        <CardHeader>
          <CardTitle>Interviews</CardTitle>
          <CardDescription>
            Scheduled interviews appear here. Today&apos;s date is {formatDate(new Date())}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {interviews.length === 0 ? (
            <EmptyState
              icon={<CalendarClock aria-hidden />}
              title="No interviews scheduled"
              description="Once you progress in an application process, interviews you schedule will be listed here."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/applications">Track applications</Link>
                </Button>
              }
            />
          ) : (
            <ul className="divide-y">
              {interviews.map((interview) => (
                <li key={interview.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {interview.job?.title ?? 'Interview'}
                      {interview.job?.company ? (
                        <span className="font-normal text-muted-foreground">
                          {' '}
                          at {interview.job.company}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDate(interview.interview_date)} ·{' '}
                      <span className="capitalize">{interview.status}</span>
                    </p>
                    {interview.notes ? (
                      <p className="mt-1 text-sm text-muted-foreground">{interview.notes}</p>
                    ) : null}
                  </div>
                  {interview.status === 'scheduled' ? (
                    <div className="flex shrink-0 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleMark(interview, 'completed')}
                        disabled={updatingId === interview.id}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden />
                        Mark done
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleMark(interview, 'cancelled')}
                        disabled={updatingId === interview.id}
                      >
                        <XCircle className="h-4 w-4" aria-hidden />
                        Cancel
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preparation checklist</CardTitle>
          <CardDescription>
            A simple starting framework before AI-generated prep packs arrive in a later phase.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li className="flex items-start gap-2">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Re-read the job description and list the top requirements you meet.
            </li>
            <li className="flex items-start gap-2">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Prepare two concise stories about your recent work using the STAR format.
            </li>
            <li className="flex items-start gap-2">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Research the company: product, customers, and recent news.
            </li>
            <li className="flex items-start gap-2">
              <BookOpenCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              Prepare two thoughtful questions to ask the interviewer.
            </li>
          </ul>
          {upcoming.length > 0 ? (
            <p className="mt-4 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              You have {upcoming.length} upcoming interview{upcoming.length === 1 ? '' : 's'}.
              The earliest is {formatDate(upcoming[0].interview_date)}.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
