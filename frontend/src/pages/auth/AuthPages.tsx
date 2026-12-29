import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Clock, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { DemoRoleSelector } from '../../components/common/DemoRoleSelector';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ENV } from '../../config/env';
import { authService } from '../../services/authService';
import { isSessionActive, useAppStore } from '../../store/appStore';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { toast } from 'sonner';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as {
    registeredEmail?: string;
    sessionExpired?: boolean;
    from?: string;
  } | null;
  const registeredEmail = routeState?.registeredEmail;
  const currentUser = useAppStore((s) => s.currentUser);
  const sessionExpiresAt = useAppStore((s) => s.sessionExpiresAt);
  const sessionExpiredReason = useAppStore((s) => s.sessionExpiredReason);
  const clearSessionNotice = useAppStore((s) => s.clearSessionNotice);
  const loginUser = useAppStore((s) => s.loginUser);
  const showExpiredBanner = Boolean(routeState?.sessionExpired || sessionExpiredReason === 'EXPIRED');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: registeredEmail || '',
      password: '',
    },
  });

  useEffect(() => {
    return () => {
      if (sessionExpiredReason === 'EXPIRED') {
        clearSessionNotice();
      }
    };
  }, [sessionExpiredReason, clearSessionNotice]);

  if (isSessionActive(currentUser, sessionExpiresAt) && currentUser) {
    return <Navigate to={ROLE_DEFINITIONS[currentUser.role].dashboardPath} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const user = await authService.login({ email: values.email, password: values.password });
      loginUser(user);
      toast.success(
        user.isDemoUser
          ? `Signed in (Demo Mode) as ${user.name}`
          : `Signed in as ${user.name}`
      );
      const targetPath =
        user.role === 'CUSTOMER' && routeState?.from?.startsWith('/customer')
          ? routeState.from
          : ROLE_DEFINITIONS[user.role].dashboardPath;
      navigate(targetPath, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid email or password.';
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <Card className={ENV.ENABLE_DEMO_MODE ? 'lg:col-span-5 space-y-6' : 'lg:col-span-6 lg:col-start-4 space-y-6'}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <BrandLogo />
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                ENV.USE_MOCK_API
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              }`}
            >
              {ENV.USE_MOCK_API ? 'Demo Auth Mode' : 'Live Spring Security'}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold mt-3">Sign in to DriveSphere</h1>
          <p className="text-xs text-slate-500">
            {ENV.USE_MOCK_API
              ? 'Mock authentication is active (e.g. aarav.sharma@example.in with any 6+ character password). Production credential verification & JWT/HttpOnly sessions are enforced by Spring Boot.'
              : 'Authenticate securely using your DriveSphere account credentials.'}
          </p>
        </div>

        {showExpiredBanner && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 font-medium"
          >
            <Clock className="h-4 w-4 shrink-0 text-[#F59E0B]" />
            <span>Your session has expired. Please sign in again to continue.</span>
          </div>
        )}

        {registeredEmail && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2 font-medium"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
            <span>
              Account created for <strong>{registeredEmail}</strong>. Please sign in to continue.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-[#DC2626] flex items-center gap-2 font-medium"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Email Address"
            type="email"
            placeholder="aarav.sharma@example.in"
            {...register('email')}
            error={errors.email?.message}
          />
          <Input
            label="Password"
            type={showPass ? 'text' : 'password'}
            placeholder="Enter your password"
            {...register('password')}
            error={errors.password?.message}
            rightAddon={
              <button type="button" onClick={() => setShowPass(!showPass)} aria-label="Toggle password visibility">
                {showPass ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
              </button>
            }
          />
          <div className="flex items-center justify-between text-xs">
            <Link to="/forgot-password" className="text-[#2563EB] hover:underline font-medium">
              Forgot password?
            </Link>
            <Link to="/register" className="text-slate-600 dark:text-slate-300 hover:underline">
              Create account
            </Link>
          </div>
          <Button type="submit" loading={loading} className="w-full" size="lg">
            {ENV.USE_MOCK_API ? 'Sign In (Demo Mode)' : 'Sign In'}
          </Button>
        </form>
      </Card>

      {ENV.ENABLE_DEMO_MODE && (
        <div className="lg:col-span-7">
          <DemoRoleSelector />
        </div>
      )}
    </div>
  );
};

const MOBILE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name must not exceed 100 characters'),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z
      .string()
      .trim()
      .regex(MOBILE_REGEX, 'Enter a valid 10-digit Indian mobile number (e.g. +91 9876543210)'),
    city: z.string().trim().optional(),
    businessName: z.string().trim().optional(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
      .regex(/[a-z]/, 'Password must include at least one lowercase letter')
      .regex(/[0-9]/, 'Password must include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the Terms and Conditions to register',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  let score = 0;
  if (pw.length >= 8) score += 25;
  if (/[A-Z]/.test(pw)) score += 25;
  if (/[0-9]/.test(pw)) score += 25;
  if (/[^A-Za-z0-9]/.test(pw)) score += 25;
  if (score <= 25) return { label: 'Weak', score, color: 'bg-[#DC2626]' };
  if (score <= 50) return { label: 'Fair', score, color: 'bg-[#F59E0B]' };
  if (score <= 75) return { label: 'Good', score, color: 'bg-[#3B82F6]' };
  return { label: 'Strong', score, color: 'bg-[#16A34A]' };
}

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'VEHICLE_OWNER' ? 'VEHICLE_OWNER' : 'CUSTOMER';
  const [accountType, setAccountType] = useState<'CUSTOMER' | 'VEHICLE_OWNER'>(initialRole);
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const logout = useAppStore((s) => s.logout);

  const {
    register,
    watch,
    setError,
    clearErrors,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      city: '',
      businessName: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const pwValue = watch('password') || '';
  const strength = getPasswordStrength(pwValue);

  const handleEmailBlur = async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return;
    try {
      const available = await authService.checkEmailAvailable(trimmed);
      if (!available) {
        setError('email', {
          type: 'manual',
          message: 'An account with this email address already exists.',
        });
      } else {
        clearErrors('email');
      }
    } catch {
      // Ignore transient pre-check errors; submit handler performs authoritative check
    }
  };

  const onSubmit = async (data: RegisterFormValues) => {
    setErrorMsg('');
    setLoading(true);
    try {
      await authService.register({
        name: data.name,
        email: data.email,
        phone: data.phone,
        password: data.password,
        city: data.city,
        role: accountType,
        businessName: data.businessName,
        acceptedTerms: data.acceptTerms,
      });
      logout();
      toast.success('Registration successful! Please sign in with your new account.');
      navigate('/login', {
        replace: true,
        state: { registeredEmail: data.email.trim().toLowerCase() },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to complete registration. Please try again.';
      setErrorMsg(message);
      if (/email|exists|duplicate/i.test(message)) {
        setError('email', { type: 'manual', message });
      }
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const emailField = register('email');

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <Card className="space-y-6">
        <div className="space-y-1">
          <BrandLogo />
          <h1 className="text-2xl font-extrabold pt-2">Create DriveSphere Account</h1>
          <p className="text-xs text-slate-500">
            Join as a renter or list your fleet as a verified partner.
          </p>
        </div>

        <Tabs
          items={[
            { id: 'CUSTOMER', label: 'Customer Registration' },
            { id: 'VEHICLE_OWNER', label: 'Vehicle Owner Registration' },
          ]}
          activeId={accountType}
          onChange={(id) => {
            setAccountType(id as 'CUSTOMER' | 'VEHICLE_OWNER');
            setErrorMsg('');
          }}
        />

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-[#DC2626] font-medium"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Input
            label="Full Name"
            {...register('name')}
            error={errors.name?.message}
            placeholder="Aarav Sharma"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Email Address"
              type="email"
              {...emailField}
              onBlur={(e) => {
                void emailField.onBlur(e);
                void handleEmailBlur(e.target.value);
              }}
              error={errors.email?.message}
              placeholder="name@example.in"
            />
            <Input
              label="Mobile Number"
              type="tel"
              {...register('phone')}
              error={errors.phone?.message}
              placeholder="+91 9876543210"
            />
          </div>

          <Input
            label="City (Optional)"
            {...register('city')}
            error={errors.city?.message}
            placeholder="Bengaluru"
          />

          {accountType === 'VEHICLE_OWNER' && (
            <Input
              label="Fleet / Business Name"
              {...register('businessName')}
              error={errors.businessName?.message}
              placeholder="Kapoor Mobility LLP"
            />
          )}

          <div className="space-y-1.5">
            <Input
              label="Password"
              type={showPass ? 'text' : 'password'}
              {...register('password')}
              error={errors.password?.message}
              placeholder="Minimum 8 characters"
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                </button>
              }
            />
            {pwValue && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <div
                    className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                    aria-label="Password strength meter"
                  >
                    <div
                      className={`h-full transition-all ${strength.color}`}
                      style={{ width: `${strength.score}%` }}
                    />
                  </div>
                  <span className="font-semibold">{strength.label}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Use 8+ characters with uppercase, lowercase, a number, and a symbol for a Strong password.
                </p>
              </div>
            )}
          </div>

          <Input
            label="Confirm Password"
            type={showConfirmPass ? 'text' : 'password'}
            {...register('confirmPassword')}
            error={errors.confirmPassword?.message}
            placeholder="Re-enter your password"
            rightAddon={
              <button
                type="button"
                onClick={() => setShowConfirmPass(!showConfirmPass)}
                aria-label="Toggle confirm password visibility"
              >
                {showConfirmPass ? (
                  <EyeOff className="h-4 w-4 text-slate-400" />
                ) : (
                  <Eye className="h-4 w-4 text-slate-400" />
                )}
              </button>
            }
          />

          <div className="space-y-1">
            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                {...register('acceptTerms')}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span>
                I accept the{' '}
                <Link to="/terms" className="text-[#2563EB] hover:underline font-semibold">
                  Terms and Conditions
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-[#2563EB] hover:underline font-semibold">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.acceptTerms?.message && (
              <p className="text-xs text-[#DC2626] font-medium" role="alert">
                {errors.acceptTerms.message}
              </p>
            )}
          </div>

          <Button type="submit" loading={loading} className="w-full" size="lg">
            Create Account
          </Button>

          <p className="text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-[#2563EB] font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </Card>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Card className="space-y-4">
        <KeyRound className="h-8 w-8 text-[#2563EB]" />
        <h1 className="text-xl font-extrabold">Forgot Password</h1>
        {sent ? (
          <div className="space-y-3 text-sm">
            <p className="text-emerald-700 dark:text-emerald-300">
              Password reset instructions prepared for <strong>{email}</strong>.
            </p>
            {devToken && (
              <p className="text-xs font-mono p-2 rounded-lg bg-slate-100 dark:bg-slate-800 break-all">
                Dev Reset Token: {devToken}
              </p>
            )}
            <Link to={devToken ? `/reset-password?token=${encodeURIComponent(devToken)}` : '/reset-password'}>
              <Button className="w-full">Proceed to Reset Password UI</Button>
            </Link>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmitting(true);
              try {
                const res = await authService.requestPasswordReset(email);
                setDevToken(res.devResetTokenPreview);
                setSent(true);
                toast.success(res.message || 'Reset link generated');
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Unable to send reset request');
              } finally {
                setSubmitting(false);
              }
            }}
            className="space-y-4"
          >
            <Input label="Registered Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" loading={submitting} className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Card className="space-y-4">
        <ShieldCheck className="h-8 w-8 text-[#16A34A]" />
        <h1 className="text-xl font-extrabold">Reset Password</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (password.length < 8 || password !== confirm) {
              toast.error('Passwords must match and be at least 8 characters.');
              return;
            }
            setSubmitting(true);
            try {
              const res = await authService.resetPassword(token.trim() || 'demo-token', password);
              toast.success(res.message || 'Password updated successfully');
              navigate('/login');
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Unable to reset password');
            } finally {
              setSubmitting(false);
            }
          }}
          className="space-y-4"
        >
          {!ENV.USE_MOCK_API && (
            <Input
              label="Reset Token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your reset token"
            />
          )}
          <Input label="New Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input label="Confirm New Password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Button type="submit" loading={submitting} className="w-full">
            Update Password
          </Button>
        </form>
      </Card>
    </div>
  );
};
