import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { DemoRoleSelector } from '../../components/common/DemoRoleSelector';
import { BrandLogo } from '../../components/common/BrandLogo';
import { authService } from '../../services/authService';
import { useAppStore } from '../../store/appStore';
import { ROLE_DEFINITIONS } from '../../config/roles';
import { toast } from 'sonner';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const loginUser = useAppStore((s) => s.loginUser);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'aarav.sharma@example.in', password: 'DemoPassword@1' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setErrorMsg('');
    setLoading(true);
    try {
      const user = await authService.login({ email: values.email, password: values.password });
      loginUser(user);
      toast.success(`Signed in as ${user.name} (${user.role})`);
      navigate(ROLE_DEFINITIONS[user.role].dashboardPath);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <Card className="lg:col-span-5 space-y-6">
        <div className="space-y-2">
          <BrandLogo />
          <h1 className="text-2xl font-extrabold mt-3">Sign in to DriveSphere</h1>
          <p className="text-xs text-slate-500">
            Simulated frontend authentication. Real JWT & Spring Security validation will be enforced by the future Java backend.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-xs text-[#DC2626] font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Email Address" type="email" {...register('email')} error={errors.email?.message} />
          <Input
            label="Password"
            type={showPass ? 'text' : 'password'}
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
            Sign In (Simulated)
          </Button>
        </form>
      </Card>

      <div className="lg:col-span-7">
        <DemoRoleSelector />
      </div>
    </div>
  );
};

const registerSchema = z.object({
  name: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(10, 'Valid 10-digit Indian phone number required'),
  city: z.string().min(2, 'City is required'),
  businessName: z.string().optional(),
  password: z.string().min(8, 'Minimum 8 characters required'),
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
  const [step, setStep] = useState<'FORM' | 'VERIFY' | 'DONE'>('FORM');
  const [otpInput, setOtpInput] = useState('4829');
  const navigate = useNavigate();
  const loginUser = useAppStore((s) => s.loginUser);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerSchema) });

  const pwValue = watch('password') || '';
  const strength = getPasswordStrength(pwValue);

  const onSubmit = async (data: RegisterFormValues) => {
    const res = await authService.register({
      name: data.name,
      email: data.email,
      phone: data.phone,
      city: data.city,
      role: accountType,
      businessName: data.businessName,
    });
    loginUser(res.user);
    setStep('VERIFY');
    toast.success('Account created! Please complete simulated email & OTP verification.');
  };

  const handleVerifyOtp = async () => {
    const res = await authService.verifyOtp(otpInput);
    if (res.verified) {
      setStep('DONE');
      toast.success('Verification complete!');
    } else {
      toast.error('Enter at least 4 digits for demo OTP verification.');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10">
      <Card className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold">Create DriveSphere Account</h1>
          <p className="text-xs text-slate-500">Join as a renter or list your fleet as a verified partner.</p>
        </div>

        {step === 'FORM' && (
          <>
            <Tabs
              items={[
                { id: 'CUSTOMER', label: 'Customer Registration' },
                { id: 'VEHICLE_OWNER', label: 'Vehicle Owner Registration' },
              ]}
              activeId={accountType}
              onChange={(id) => setAccountType(id as 'CUSTOMER' | 'VEHICLE_OWNER')}
            />
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input label="Full Name" {...register('name')} error={errors.name?.message} placeholder="Aarav Sharma" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Email" type="email" {...register('email')} error={errors.email?.message} placeholder="name@example.in" />
                <Input label="Mobile (+91)" {...register('phone')} error={errors.phone?.message} placeholder="9876543210" />
              </div>
              <Input label="City" {...register('city')} error={errors.city?.message} placeholder="Bengaluru" />
              {accountType === 'VEHICLE_OWNER' && (
                <Input label="Fleet / Business Name" {...register('businessName')} placeholder="Kapoor Mobility LLP" />
              )}
              <div className="space-y-1.5">
                <Input
                  label="Password"
                  type={showPass ? 'text' : 'password'}
                  {...register('password')}
                  error={errors.password?.message}
                  rightAddon={
                    <button type="button" onClick={() => setShowPass(!showPass)} aria-label="Toggle password">
                      {showPass ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                    </button>
                  }
                />
                {pwValue && (
                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full ${strength.color}`} style={{ width: `${strength.score}%` }} />
                    </div>
                    <span className="font-semibold">{strength.label}</span>
                  </div>
                )}
              </div>
              <Button type="submit" className="w-full" size="lg">
                Continue to Verification
              </Button>
            </form>
          </>
        )}

        {step === 'VERIFY' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white">Simulated Email & OTP Verification</p>
                <p className="text-slate-600 dark:text-slate-300">
                  Demo Status: <strong>Email Verification Pending</strong>. Enter the simulated 4-digit OTP (e.g. 4829) below.
                </p>
              </div>
            </div>
            <Input label="Demo OTP Code" value={otpInput} onChange={(e) => setOtpInput(e.target.value)} />
            <Button onClick={handleVerifyOtp} className="w-full">
              Verify OTP & Activate Demo Account
            </Button>
          </div>
        )}

        {step === 'DONE' && (
          <div className="text-center py-6 space-y-4">
            <CheckCircle2 className="h-12 w-12 text-[#16A34A] mx-auto" />
            <h2 className="text-xl font-bold">Account Verification Status: VERIFIED (Demo)</h2>
            <p className="text-xs text-slate-500">
              Your {accountType === 'VEHICLE_OWNER' ? 'Vehicle Owner' : 'Customer'} demo session is ready.
            </p>
            <Button onClick={() => navigate(accountType === 'VEHICLE_OWNER' ? '/owner' : '/customer')}>
              Proceed to Dashboard
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Card className="space-y-4">
        <KeyRound className="h-8 w-8 text-[#2563EB]" />
        <h1 className="text-xl font-extrabold">Forgot Password</h1>
        {sent ? (
          <div className="space-y-3 text-sm">
            <p className="text-emerald-700 dark:text-emerald-300">
              Simulated password reset instructions prepared for <strong>{email}</strong>.
            </p>
            <Link to="/reset-password">
              <Button className="w-full">Proceed to Reset Password UI</Button>
            </Link>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await authService.requestPasswordReset(email);
              setSent(true);
              toast.success('Reset link simulated');
            }}
            className="space-y-4"
          >
            <Input label="Registered Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button type="submit" className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const navigate = useNavigate();

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <Card className="space-y-4">
        <ShieldCheck className="h-8 w-8 text-[#16A34A]" />
        <h1 className="text-xl font-extrabold">Reset Password</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (password.length < 8 || password !== confirm) {
              toast.error('Passwords must match and be at least 8 characters.');
              return;
            }
            toast.success('Password updated in demo flow');
            navigate('/login');
          }}
          className="space-y-4"
        >
          <Input label="New Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input label="Confirm New Password" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <Button type="submit" className="w-full">
            Update Password
          </Button>
        </form>
      </Card>
    </div>
  );
};
