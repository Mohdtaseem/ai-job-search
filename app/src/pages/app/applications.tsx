import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { applicationsApi } from '@/services/jobs';
import type { Application, ApplicationStatus } from '@/types';
import { formatDate } from '@/lib/utils';
import { StatusBadge } from '@/pages/app/dashboard';

const STATUS_OPTIONS: ApplicationStatus[] = [
  'saved',
  'applied',
  'screening',
  'interviewing',
  'offer',
  'rejected',
  'withdrawn',
];

export default function ApplicationsPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    applicationsApi
      .list(userId)
      .then((data) => {
        if (!cancelled) setApplications(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load applications.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleStatusChange = async (application: Application, status: ApplicationStatus) => {
    if (!userId) return;
    setUpdatingId(application.id);
    setError(null);
    try {
      const updated = await applicationsApi.updateStatus(userId, application.id, status);
      setApplications((current) =>
        current.map((a) => (a.id === application.id ? { ...a, ...updated } : a)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRemove = async (application: Application) => {
    if (!userId) return;
    if (!window.confirm(`Remove your application to "${application.job?.title ?? 'this job'}"?`)) {
      return;
    }
    setRemovingId(application.id);
    setError(null);
    try {
      await applicationsApi.remove(userId, application.id);
      setApplications((current) => current.filter((a) => a.id !== application.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove application.');
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) return <Spinner fullPage label="Loading applications…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Track every role you've applied to and where it stands."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/jobs">Find more jobs</Link>
          </Button>
        }
      />

      {error ? <AlertMessage variant="error">{error}</AlertMessage> : null}

      {applications.length === 0 ? (
        <EmptyState
          icon={<BriefcaseBusiness aria-hidden />}
          title="No applications yet"
          description="Mark a job as applied from the job search page and it will appear here for tracking."
          action={
            <Button asChild size="sm">
              <Link to="/jobs">Browse jobs</Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4 font-medium">Job</th>
                    <th className="pb-2 pr-4 font-medium">Company</th>
                    <th className="pb-2 pr-4 font-medium">Status</th>
                    <th className="pb-2 pr-4 font-medium">Applied</th>
                    <th className="pb-2 pr-4 font-medium">Updated</th>
                    <th className="pb-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((application) => (
                    <tr key={application.id} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium">
                        {application.job?.title ?? 'Removed job'}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {application.job?.company ?? '—'}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <StatusBadge status={application.status} />
                          <label className="sr-only" htmlFor={`status-${application.id}`}>
                            Update status
                          </label>
                          <select
                            id={`status-${application.id}`}
                            value={application.status}
                            disabled={updatingId === application.id}
                            onChange={(event) =>
                              handleStatusChange(
                                application,
                                event.target.value as ApplicationStatus,
                              )
                            }
                            className="rounded-md border border-input bg-card px-2 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {application.applied_at ? formatDate(application.applied_at) : '—'}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {formatDate(application.updated_at)}
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleRemove(application)}
                            disabled={removingId === application.id}
                            aria-label={`Remove application to ${application.job?.title ?? 'job'}`}
                            title="Remove application"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
