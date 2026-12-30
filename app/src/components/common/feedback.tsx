import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SpinnerProps {
  label?: string;
  className?: string;
  fullPage?: boolean;
}

export function Spinner({ label, className, fullPage = false }: SpinnerProps) {
  const content = (
    <div className={cn('flex items-center justify-center gap-2', className)} role="status">
      <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden />
      {label ? <span className="text-sm text-muted-foreground">{label}</span> : null}
      <span className="sr-only">Loading</span>
    </div>
  );
  if (!fullPage) return content;
  return <div className="flex min-h-[50vh] items-center justify-center">{content}</div>;
}

interface AlertMessageProps {
  variant: 'error' | 'success' | 'info';
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<AlertMessageProps['variant'], string> = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  success: 'border-success/30 bg-success/5 text-success',
  info: 'border-primary/30 bg-primary/5 text-primary',
};

export function AlertMessage({ variant, children, className }: AlertMessageProps) {
  return (
    <div
      role="alert"
      className={cn('rounded-md border px-3 py-2 text-sm', variantStyles[variant], className)}
    >
      {children}
    </div>
  );
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed bg-card px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground [&_svg]:size-5">
        {icon}
      </div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
