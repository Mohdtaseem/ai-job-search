import { useCallback, useEffect, useState } from 'react';
import { BookmarkPlus, BookmarkCheck, Briefcase, Search, Send } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import { Input } from '@/components/common/input';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { applicationsApi, jobsApi, savedJobsApi } from '@/services/jobs';
import type { Job } from '@/types';
import { formatDate, formatSalary } from '@/lib/utils';

const PAGE_SIZE = 12;

export default function JobSearchPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [queryInput, setQueryInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');

  const [jobs, setJobs] = useState<Job[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingJobId, setPendingJobId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([
      savedJobsApi.list(userId),
      applicationsApi.list(userId),
    ])
      .then(([saved, applications]) => {
        if (cancelled) return;
        setSavedIds(new Set(saved.map((s) => s.job_id)));
        setAppliedIds(new Set(applications.map((a) => a.job_id)));
      })
      .catch(() => {
        // Non-blocking: the save/apply buttons still work via upsert.
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { jobs: data, count: totalCount } = await jobsApi.search({
        query: activeQuery || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setJobs(data);
      setCount(totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load jobs.');
    } finally {
      setLoading(false);
    }
  }, [activeQuery, page]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(0);
    setActiveQuery(queryInput.trim());
  };

  const handleSave = async (job: Job) => {
    if (!userId) return;
    setPendingJobId(job.id);
    setActionError(null);
    setActionMessage(null);
    try {
      if (savedIds.has(job.id)) {
        await savedJobsApi.unsave(userId, job.id);
        setSavedIds((current) => {
          const next = new Set(current);
          next.delete(job.id);
          return next;
        });
        setActionMessage(`Removed "${job.title}" from saved jobs.`);
      } else {
        await savedJobsApi.save(userId, job.id);
        setSavedIds((current) => new Set(current).add(job.id));
        setActionMessage(`Saved "${job.title}".`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setPendingJobId(null);
    }
  };

  const handleApply = async (job: Job) => {
    if (!userId) return;
    setPendingJobId(job.id);
    setActionError(null);
    setActionMessage(null);
    try {
      await applicationsApi.apply(userId, job.id);
      setAppliedIds((current) => new Set(current).add(job.id));
      setActionMessage(`Marked "${job.title}" as applied.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not record application.');
    } finally {
      setPendingJobId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find Jobs"
        description="Search the job catalog and save or apply to interesting roles."
      />

      <form onSubmit={handleSearch} className="flex gap-2" role="search">
        <div className="flex-1">
          <Input
            type="search"
            placeholder="Search by job title or company…"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            aria-label="Search jobs"
          />
        </div>
        <Button type="submit" disabled={loading}>
          <Search className="h-4 w-4" aria-hidden />
          Search
        </Button>
      </form>

      {actionMessage ? <AlertMessage variant="success">{actionMessage}</AlertMessage> : null}
      {actionError ? <AlertMessage variant="error">{actionError}</AlertMessage> : null}
      {error ? <AlertMessage variant="error">{error}</AlertMessage> : null}

      {loading ? (
        <Spinner label="Loading jobs…" />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Briefcase aria-hidden />}
          title="No jobs found"
          description={
            activeQuery
              ? `No jobs match "${activeQuery}". Try a different search term.`
              : 'The job catalog is empty right now. Jobs are added by administrators and data pipelines — check back soon.'
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {count} job{count === 1 ? '' : 's'} found
            {activeQuery ? ` for "${activeQuery}"` : ''}
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                saved={savedIds.has(job.id)}
                applied={appliedIds.has(job.id)}
                pending={pendingJobId === job.id}
                onSave={() => handleSave(job)}
                onApply={() => handleApply(job)}
              />
            ))}
          </div>
          {totalPages > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function JobCard(props: {
  job: Job;
  saved: boolean;
  applied: boolean;
  pending: boolean;
  onSave: () => void;
  onApply: () => void;
}) {
  const { job } = props;
  return (
    <Card className="flex flex-col">
      <CardContent className="flex flex-1 flex-col gap-3 pt-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold leading-snug">{job.title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {job.company}
              {job.location ? ` · ${job.location}` : ''}
            </p>
          </div>
          {job.employment_type ? (
            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium capitalize text-muted-foreground">
              {job.employment_type.replace('_', ' ')}
            </span>
          ) : null}
        </div>

        {job.description ? (
          <p className="line-clamp-3 text-sm text-muted-foreground">{job.description}</p>
        ) : null}

        <div className="mt-auto space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{formatSalary(job.salary_min, job.salary_max)}</span>
            <span>Posted {formatDate(job.created_at)}</span>
            {job.source ? <span>via {job.source}</span> : null}
          </div>
          <div className="flex gap-2">
            <Button
              variant={props.saved ? 'secondary' : 'outline'}
              size="sm"
              className="flex-1"
              onClick={props.onSave}
              disabled={props.pending}
            >
              {props.saved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" aria-hidden />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4" aria-hidden />
                  Save
                </>
              )}
            </Button>
            <Button
              size="sm"
              className="flex-1"
              onClick={props.onApply}
              disabled={props.pending || props.applied}
            >
              <Send className="h-4 w-4" aria-hidden />
              {props.applied ? 'Applied' : 'Mark applied'}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
