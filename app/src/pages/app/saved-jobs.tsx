import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { applicationsApi, savedJobsApi } from '@/services/jobs';
import type { SavedJob } from '@/types';
import { formatDate, formatSalary } from '@/lib/utils';

export default function SavedJobsPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    savedJobsApi
      .list(userId)
      .then((data) => {
        if (!cancelled) setSavedJobs(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load saved jobs.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleRemove = async (savedJob: SavedJob) => {
    if (!userId) return;
    setRemovingId(savedJob.id);
    setError(null);
    try {
      await savedJobsApi.unsave(userId, savedJob.job_id);
      setSavedJobs((current) => current.filter((s) => s.id !== savedJob.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove saved job.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleApply = async (savedJob: SavedJob) => {
    if (!userId || !savedJob.job) return;
    setApplyingId(savedJob.id);
    setError(null);
    setMessage(null);
    try {
      await applicationsApi.apply(userId, savedJob.job_id);
      setMessage(`Marked "${savedJob.job.title}" as applied.`);
      await savedJobsApi.unsave(userId, savedJob.job_id);
      setSavedJobs((current) => current.filter((s) => s.id !== savedJob.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record application.');
    } finally {
      setApplyingId(null);
    }
  };

  if (loading) return <Spinner fullPage label="Loading saved jobs…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Saved Jobs"
        description="Roles you've bookmarked to revisit later."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/jobs">Browse more jobs</Link>
          </Button>
        }
      />

      {message ? <AlertMessage variant="success">{message}</AlertMessage> : null}
      {error ? <AlertMessage variant="error">{error}</AlertMessage> : null}

      {savedJobs.length === 0 ? (
        <EmptyState
          icon={<Bookmark aria-hidden />}
          title="No saved jobs yet"
          description="When you find an interesting role in job search, save it and it will show up here."
          action={
            <Button asChild size="sm">
              <Link to="/jobs">Find jobs</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {savedJobs.map((savedJob) =>
            savedJob.job ? (
              <Card key={savedJob.id}>
                <CardContent className="flex flex-col gap-3 pt-6">
                  <div>
                    <h2 className="text-sm font-semibold leading-snug">{savedJob.job.title}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {savedJob.job.company}
                      {savedJob.job.location ? ` · ${savedJob.job.location}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      {formatSalary(savedJob.job.salary_min, savedJob.job.salary_max)}
                    </span>
                    <span>Saved {formatDate(savedJob.created_at)}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleRemove(savedJob)}
                      disabled={removingId === savedJob.id || applyingId === savedJob.id}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                      Remove
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => handleApply(savedJob)}
                      disabled={applyingId === savedJob.id || removingId === savedJob.id}
                    >
                      <Send className="h-4 w-4" aria-hidden />
                      Mark applied
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}
