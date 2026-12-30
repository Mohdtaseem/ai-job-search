import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Briefcase,
  FileText,
  LayoutDashboard,
  LineChart,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/common/button';

interface Feature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const features: Feature[] = [
  {
    icon: FileText,
    title: 'Resume management',
    description:
      'Upload and organize your resumes securely, with AI-powered analysis on the way.',
  },
  {
    icon: Briefcase,
    title: 'Job discovery',
    description: 'Search a curated job catalog and save the roles that matter to you.',
  },
  {
    icon: Bot,
    title: 'AI recommendations',
    description: 'Get matched with roles that fit your profile as our AI learns your goals.',
  },
  {
    icon: LineChart,
    title: 'Application tracking',
    description: 'Track every application from first contact to offer in one clear pipeline.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 text-base font-semibold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Briefcase className="h-4 w-4" aria-hidden />
            </span>
            JobPilot
          </Link>
          <nav className="flex items-center gap-2 sm:gap-4">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">Get started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:px-6 sm:pt-28">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Bot className="h-3.5 w-3.5 text-primary" aria-hidden />
            AI-powered job search
          </span>
          <h1 className="mx-auto mt-6 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
            Your job search, finally under control
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
            Manage your profile, organize resumes, discover relevant roles, and track every
            application in one professional workspace.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link to="/register">
                Create free account
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-lg border bg-card p-6 shadow-sm transition-shadow hover:shadow"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <feature.icon className="h-5 w-5" aria-hidden />
                </div>
                <h2 className="text-sm font-semibold">{feature.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t bg-card">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-12 text-center sm:px-6 md:flex-row md:text-left">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                Ready to organize your search?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Free to start. Your data stays private to your account.
              </p>
            </div>
            <Button asChild size="lg">
              <Link to="/register">
                <LayoutDashboard className="h-4 w-4" aria-hidden />
                Go to dashboard
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card py-6">
        <p className="text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} JobPilot. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
