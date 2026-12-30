import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpenCheck,
  Briefcase,
  BriefcaseBusiness,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/common/button';
import { Spinner } from '@/components/common/feedback';
import { useAuth } from '@/contexts/auth-context';
import { cn, getInitials } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/profile', label: 'My Profile', icon: UserRound },
  { to: '/resumes', label: 'My Resumes', icon: FileText },
  { to: '/jobs', label: 'Find Jobs', icon: Search },
  { to: '/saved-jobs', label: 'Saved Jobs', icon: Briefcase },
  { to: '/applications', label: 'Applications', icon: BriefcaseBusiness },
  { to: '/interview-prep', label: 'Interview Prep', icon: BookOpenCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function AppLayout() {
  const { user, signOut, initializing } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  if (initializing) {
    return <Spinner fullPage label="Loading your workspace…" />;
  }

  const email = user?.email ?? '';
  const fullName = (user?.user_metadata?.full_name as string | undefined) ?? '';

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b px-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Briefcase className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-base font-semibold">JobPilot</span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main navigation">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )
            }
          >
            <item.icon className="h-4 w-4 shrink-0" aria-hidden />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t p-3">
        <div className="flex items-center gap-3 rounded-md px-3 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {getInitials(fullName, email)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{fullName || 'Your account'}</p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start text-muted-foreground"
          onClick={handleSignOut}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-card lg:block">
        {sidebar}
      </aside>

      {/* Mobile sidebar overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-foreground/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      ) : null}
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r bg-card transition-transform duration-200 lg:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <button
          type="button"
          className="absolute right-3 top-4 rounded-md p-1 text-muted-foreground hover:bg-accent"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        {sidebar}
      </div>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="rounded-md p-2 text-muted-foreground hover:bg-accent lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>

          <div className="flex min-w-0 flex-1 items-center">
            <Link
              to="/jobs"
              className="flex w-full max-w-xs items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-input hover:text-foreground"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              Search jobs…
            </Link>
          </div>

          <button
            type="button"
            className="relative rounded-md p-2 text-muted-foreground hover:bg-accent"
            aria-label="Notifications (coming soon)"
            title="Notifications coming soon"
          >
            <Bell className="h-5 w-5" aria-hidden />
          </button>

          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link to="/profile" className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {getInitials(fullName, email)}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {fullName || 'Account'}
                </span>
              </Link>
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
