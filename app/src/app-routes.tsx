import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/auth-context';
import { RedirectIfAuthenticated, RequireAuth } from '@/components/layout/protected-route';
import AppLayout from '@/components/layout/app-layout';
import LandingPage from '@/pages/landing';
import LoginPage from '@/pages/auth/login';
import RegisterPage from '@/pages/auth/register';
import ForgotPasswordPage from '@/pages/auth/forgot-password';
import DashboardPage from '@/pages/app/dashboard';
import ProfilePage from '@/pages/app/profile';
import ResumesPage from '@/pages/app/resumes';
import JobSearchPage from '@/pages/app/job-search';
import SavedJobsPage from '@/pages/app/saved-jobs';
import ApplicationsPage from '@/pages/app/applications';
import InterviewPrepPage from '@/pages/app/interview-prep';
import SettingsPage from '@/pages/app/settings';
import { Spinner } from '@/components/common/feedback';

export default function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route element={<RedirectIfAuthenticated />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Protected application */}
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/resumes" element={<ResumesPage />} />
            <Route path="/jobs" element={<JobSearchPage />} />
            <Route path="/saved-jobs" element={<SavedJobsPage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/interview-prep" element={<InterviewPrepPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Spinner fullPage label="Page not found" />} />
      </Routes>
    </AuthProvider>
  );
}
