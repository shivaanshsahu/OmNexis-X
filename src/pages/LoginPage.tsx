import { Navigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo } from '../components/BrandLogo';
import { EmailLoginForm } from '../components/EmailLoginForm';
import { cn } from '../utils/cn';

export function LoginPage() {
  const { session, loadingAuth } = useAuth();
  const { isDark } = useTheme();

  if (!loadingAuth && session) {
    const home =
      session.role === 'CITIZEN'
        ? '/citizen'
        : session.role === 'DEPARTMENT_OFFICIAL'
          ? '/department'
          : '/admin';
    return <Navigate to={home} replace />;
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-5xl items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid w-full items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <BrandLogo />
          <h1
            className={cn(
              'mt-6 font-display text-3xl font-bold leading-tight sm:text-4xl',
              isDark ? 'text-[#F4F7FC]' : 'text-slate-900',
            )}
          >
            Instant Email Portal Access.
          </h1>
          <p className={cn('mt-3 text-sm leading-relaxed', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
            Enter your email address and choose a role to enter CivicResolve — no passwords, no OTP,
            and no verification delay required.
          </p>

          <div className="m3-glass mt-6 rounded-[24px] p-5 text-xs">
            <div className="flex items-start gap-3">
              <ShieldCheck
                className={cn(
                  'mt-0.5 h-5 w-5 shrink-0',
                  isDark ? 'text-[#22C98B]' : 'text-emerald-600',
                )}
              />
              <div>
                <p className={cn('font-semibold', isDark ? 'text-[#F4F7FC]' : 'text-slate-900')}>
                  Role-Scoped Privacy &amp; Oversight
                </p>
                <p className={cn('mt-0.5 text-[11px] leading-relaxed', isDark ? 'text-[#94A6C8]' : 'text-slate-600')}>
                  Citizens see only their own complaints. Officers and Administrators have dedicated
                  workspaces, and every case requires authorised human sign-off to close.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <EmailLoginForm />
        </div>
      </div>
    </div>
  );
}
