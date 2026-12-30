import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FileText, FileUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/common/button';
import { AlertMessage, EmptyState, Spinner } from '@/components/common/feedback';
import { PageHeader } from '@/components/dashboard/page-header';
import { Card, CardContent } from '@/components/common/card';
import { useAuth } from '@/contexts/auth-context';
import { resumeApi, validateResumeFile, MAX_RESUME_SIZE_BYTES } from '@/services/resumes';
import type { Resume } from '@/types';
import { formatBytes, formatDate } from '@/lib/utils';

export default function ResumesPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewError, setViewError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setListError(null);
    try {
      const data = await resumeApi.list(userId);
      setResumes(data);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !userId) return;

    setUploadError(null);
    const validationError = validateResumeFile(file);
    if (validationError) {
      setUploadError(validationError);
      return;
    }

    setUploading(true);
    try {
      await resumeApi.upload(userId, file);
      await load();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (resume: Resume) => {
    if (!window.confirm(`Delete "${resume.file_name}"? This cannot be undone.`)) return;
    setDeletingId(resume.id);
    setViewError(null);
    try {
      await resumeApi.remove(resume);
      setResumes((current) => current.filter((r) => r.id !== resume.id));
    } catch (err) {
      setViewError(err instanceof Error ? err.message : 'Failed to delete resume.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleView = async (resume: Resume) => {
    setViewError(null);
    try {
      const url = await resumeApi.createSignedUrl(resume);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setViewError(err instanceof Error ? err.message : 'Could not open file.');
    }
  };

  if (loading) return <Spinner fullPage label="Loading resumes…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Resumes"
        description="Upload and manage your resumes. Files are private to your account."
        actions={
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <FileUp className="h-4 w-4" aria-hidden />
            {uploading ? 'Uploading…' : 'Upload resume'}
          </Button>
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={handleFileSelected}
        aria-label="Upload resume file"
      />

      {uploadError ? <AlertMessage variant="error">{uploadError}</AlertMessage> : null}
      {listError ? <AlertMessage variant="error">{listError}</AlertMessage> : null}
      {viewError ? <AlertMessage variant="error">{viewError}</AlertMessage> : null}

      <p className="text-xs text-muted-foreground">
        Accepted formats: PDF or DOCX, up to {formatBytes(MAX_RESUME_SIZE_BYTES)}.
      </p>

      {resumes.length === 0 ? (
        <EmptyState
          icon={<FileText aria-hidden />}
          title="No resumes uploaded yet"
          description="Upload your first resume to get started. You'll be able to use it for AI-generated application documents in a later phase."
          action={
            <Button onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              <FileUp className="h-4 w-4" aria-hidden />
              Upload resume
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
                    <th className="pb-2 pr-4 font-medium">Name</th>
                    <th className="pb-2 pr-4 font-medium">Type</th>
                    <th className="pb-2 pr-4 font-medium">Uploaded</th>
                    <th className="pb-2 pr-4 font-medium">Parsing status</th>
                    <th className="pb-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resumes.map((resume) => (
                    <tr key={resume.id} className="border-b last:border-0">
                      <td className="py-3 pr-4">
                        <span className="flex items-center gap-2 font-medium">
                          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                          {resume.file_name}
                        </span>
                      </td>
                      <td className="py-3 pr-4 uppercase text-muted-foreground">{resume.file_type}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {formatDate(resume.created_at)}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                          {resume.parsed_text ? 'Parsed' : 'Pending (Phase 2)'}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleView(resume)}
                            aria-label={`View ${resume.file_name}`}
                            title="View file"
                          >
                            <Eye className="h-4 w-4" aria-hidden />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(resume)}
                            disabled={deletingId === resume.id}
                            aria-label={`Delete ${resume.file_name}`}
                            title="Delete file"
                            className="text-destructive hover:text-destructive"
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
