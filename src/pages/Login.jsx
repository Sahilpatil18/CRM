import React, { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import ThemeToggle from '../components/common/ThemeToggle';
import LoginBackdrop from '../components/login/LoginBackdrop';
import {
  IconAlertCircle,
  IconClock,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
  IconShield,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SESSION_DURATION_HOURS } from '../data/mockUsers';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INFO_TOPICS = {
  'whats-new': {
    title: "What's in PulseCRM",
    subtitle: 'Everything your sales team needs in one focused workspace.',
    items: [
      'Real-time lead pipeline & stage tracking across every deal',
      'Scheduled follow-up reminders with overdue & today filters',
      'Centralized client notes, activity timeline, and CSV exports',
    ],
  },
  'why-crm': {
    title: 'Built for Focused Sales Teams',
    subtitle: 'Fast, secure, and role-aware workspace access.',
    items: [
      `Protected ${SESSION_DURATION_HOURS}-hour authenticated session support`,
      'Role-based workspace controls for Admin and Sales teams',
      'Adaptive Light & Dark themes for comfortable all-day use',
    ],
  },
};

export default function Login() {
  const { isAuthenticated, sessionExpiredNotice, clearSessionNotice, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState(null);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [infoTopic, setInfoTopic] = useState(null);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validateField = (name, value) => {
    if (name === 'email') {
      if (!value.trim()) return 'Please enter your work email address.';
      if (!EMAIL_REGEX.test(value.trim())) {
        return 'Please enter a valid email address (e.g., name@company.com).';
      }
    }
    if (name === 'password') {
      if (!value) return 'Please enter your password.';
      if (value.length < 6) return 'Password must be at least 6 characters long.';
    }
    return '';
  };

  const handleEmailChange = (e) => {
    const val = e.target.value;
    setEmail(val);
    if (authError) setAuthError(null);
    if (sessionExpiredNotice) clearSessionNotice();
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: validateField('email', val) }));
    }
  };

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    if (authError) setAuthError(null);
    if (sessionExpiredNotice) clearSessionNotice();
    if (errors.password) {
      setErrors((prev) => ({ ...prev, password: validateField('password', val) }));
    }
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const value = field === 'email' ? email : password;
    const msg = validateField(field, value);
    setErrors((prev) => ({ ...prev, [field]: msg }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const emailErr = validateField('email', email);
    const passwordErr = validateField('password', password);

    if (emailErr || passwordErr) {
      setTouched({ email: true, password: true });
      setErrors({ email: emailErr, password: passwordErr });
      if (emailErr && emailRef.current) {
        emailRef.current.focus();
      } else if (passwordErr && passwordRef.current) {
        passwordRef.current.focus();
      }
      return;
    }

    setAuthError(null);
    setSubmitting(true);
    try {
      const result = await login({ email, password, rememberMe });
      if (!result.ok) {
        setAuthError({ code: result.code, message: result.error });
        if (passwordRef.current) passwordRef.current.focus();
        return;
      }
      showToast({
        title: `Welcome back, ${result.user.name}`,
        message: `Signed in as ${result.user.role} (${SESSION_DURATION_HOURS}-hour session started).`,
        type: 'success',
      });
      navigate('/dashboard', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = (e) => {
    e.preventDefault();
    if (!resetEmail.trim() || !EMAIL_REGEX.test(resetEmail.trim())) {
      setResetError('Enter a valid email address to receive reset instructions.');
      return;
    }
    setResetError('');
    setForgotOpen(false);
    setResetEmail('');
    showToast({
      title: 'Reset link sent',
      message: 'Password recovery instructions have been sent to your email.',
      type: 'success',
    });
  };

  const activeInfo = infoTopic ? INFO_TOPICS[infoTopic] : null;

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#131C2A] text-ink-primary flex flex-col theme-transition">
      {/* Animated 3D Hexagonal Globe & Atmospheric Backdrop */}
      <LoginBackdrop />

      {/* Top Overlay Header: Theme Toggle + Top-Right Brand Wordmark */}
      <header className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-14 pt-5 sm:pt-7 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-3 py-1.5 text-xs font-medium text-white/90">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-[#48B8A5] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#48B8A5]" />
          </span>
          <span>Sales Enquiries &amp; Leads CRM</span>
        </div>

        <div className="login-brand-enter flex items-center gap-4 sm:gap-5">
          <ThemeToggle className="!bg-white/10 !border-white/20 !text-white hover:!bg-white/20 backdrop-blur-md" />
          <div className="hidden sm:flex items-baseline gap-1 select-none">
            <span className="text-2xl lg:text-4xl font-bold tracking-tight text-white drop-shadow-sm">
              Pulse
            </span>
            <span className="text-2xl lg:text-4xl font-bold tracking-tight text-[#48B8A5] drop-shadow-sm">
              CRM
            </span>
          </div>
        </div>
      </header>

      {/* Main Content: Left-Anchored Floating Login Card (Centered on smaller screens) */}
      <main className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-14 py-6 sm:py-8 flex items-center justify-center lg:justify-start">
        <section
          aria-label="Sign in to PulseCRM"
          className="login-card-enter w-full max-w-[432px] rounded-3xl border border-line/80 bg-surface-card text-ink-primary shadow-modal p-6 sm:p-8 relative"
        >
          <div className="login-stagger">
            {/* Subtle Card Top Row */}
            <div className="flex items-center justify-between text-xs text-ink-secondary mb-4">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-accent" aria-hidden="true" />
                PulseCRM Workspace
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <IconShield className="w-3.5 h-3.5 text-brand-primary" />
                Protected Login
              </span>
            </div>

            {/* Centered Hexagonal Layered Emblem */}
            <div className="flex flex-col items-center text-center mb-6">
              <div className="group relative mb-3.5 flex items-center justify-center">
                <svg
                  viewBox="0 0 76 76"
                  className="w-16 h-16 transition-transform duration-300 group-hover:scale-105"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M38 4 L68 21 L68 55 L38 72 L8 55 L8 21 Z"
                    className="fill-brand-secondary dark:fill-surface-muted stroke-line"
                    strokeWidth="1.5"
                  />
                  {/* Stacked Isometric Layers Mark */}
                  <path
                    d="M38 23 L52 30.5 L38 38 L24 30.5 Z"
                    className="fill-brand-primary"
                  />
                  <path
                    d="M25.5 36.5 L38 43.2 L50.5 36.5 L53 39 L38 47 L23 39 Z"
                    className="fill-brand-primary opacity-80"
                  />
                  <path
                    d="M25.5 43.5 L38 50.2 L50.5 43.5 L53 46 L38 54 L23 46 Z"
                    className="fill-brand-accent"
                  />
                </svg>
              </div>

              <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
                Welcome back
              </h1>
              <p className="text-xs text-ink-secondary mt-1">
                Sign in to access your PulseCRM workspace
              </p>
            </div>

            {sessionExpiredNotice && (
              <div
                role="alert"
                className="mb-4 p-3 rounded-xl border border-[#F9DFBA] bg-[#FFF5E6] dark:bg-[#E09B3D]/15 dark:border-[#E09B3D]/35 flex items-start gap-2 text-xs font-medium text-[#9A5B13] dark:text-[#F4C47D]"
              >
                <IconClock className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Your 12-hour session has expired. Please sign in again to continue.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className={`login-error-shake p-3.5 rounded-xl border flex items-start gap-2.5 text-xs font-medium ${
                    authError.code === 'DEACTIVATED_USER'
                      ? 'border-[#F2B8BA] bg-[#FDF0F0] text-[#A8383B] dark:bg-[#D96B6E]/20 dark:border-[#D96B6E]/40 dark:text-[#F6C2C3]'
                      : 'border-[#F5D0D1] bg-[#FDF0F0] text-[#C03A3E] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35 dark:text-[#F2A4A6]'
                  }`}
                >
                  {authError.code === 'DEACTIVATED_USER' ? (
                    <IconShield className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <IconAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div>
                    {authError.code === 'DEACTIVATED_USER' && (
                      <p className="font-bold mb-0.5">Account Deactivated</p>
                    )}
                    <p>{authError.message}</p>
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-ink-primary mb-1.5"
                >
                  Email Address <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                </label>
                <div className="relative group">
                  <IconMail className="w-4 h-4 text-ink-muted group-focus-within:text-brand-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={email}
                    onChange={handleEmailChange}
                    onBlur={() => handleBlur('email')}
                    aria-invalid={Boolean(touched.email && errors.email)}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    placeholder="you@company.com"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm bg-surface-muted/85 focus:bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                      touched.email && errors.email
                        ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                        : 'border-transparent focus:border-brand-primary focus:ring-[#4F83CC]/20'
                    }`}
                  />
                </div>
                {touched.email && errors.email && (
                  <p
                    id="login-email-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
                  >
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.email}</span>
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-ink-primary"
                  >
                    Password <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetError('');
                      setForgotOpen(true);
                    }}
                    className="text-xs font-semibold text-ink-secondary hover:text-brand-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative group">
                  <IconLock className="w-4 h-4 text-ink-muted group-focus-within:text-brand-primary transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    required
                    value={password}
                    onChange={handlePasswordChange}
                    onBlur={() => handleBlur('password')}
                    aria-invalid={Boolean(touched.password && errors.password)}
                    aria-describedby={errors.password ? 'login-password-error' : undefined}
                    placeholder="Enter your password"
                    className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm bg-surface-muted/85 focus:bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                      touched.password && errors.password
                        ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                        : 'border-transparent focus:border-brand-primary focus:ring-[#4F83CC]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-card/70"
                  >
                    {showPassword ? (
                      <IconEyeOff className="w-4 h-4" />
                    ) : (
                      <IconEye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {touched.password && errors.password && (
                  <p
                    id="login-password-error"
                    role="alert"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
                  >
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.password}</span>
                  </p>
                )}
              </div>

              {/* Remember me */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-brand-primary focus:ring-[#4F83CC]/30"
                  />
                  <span className="text-xs font-medium text-ink-secondary">
                    Keep 12-hour session
                  </span>
                </label>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="login-btn-sheen w-full py-3 mt-1"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Log in</span>
                )}
              </Button>
            </form>

            {/* Bottom Dual Quick-Info Tiles (matching reference layout) */}
            <div className="grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-line/70">
              <button
                type="button"
                onClick={() => setInfoTopic('whats-new')}
                className="login-tile group text-left rounded-xl bg-surface-muted/85 hover:bg-surface-hover border border-line/70 hover:border-brand-primary/40 p-3 flex flex-col justify-between gap-3 shadow-sm hover:shadow-soft"
              >
                <span className="w-7 h-7 rounded-lg bg-brand-secondary dark:bg-surface-card flex items-center justify-center text-brand-primary">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z" />
                  </svg>
                </span>
                <span className="flex items-center justify-between gap-1 text-[11px] font-semibold text-brand-primary">
                  <span className="leading-snug">What&apos;s in PulseCRM</span>
                  <svg
                    className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setInfoTopic('why-crm')}
                className="login-tile group text-left rounded-xl bg-surface-muted/85 hover:bg-surface-hover border border-line/70 hover:border-brand-accent/50 p-3 flex flex-col justify-between gap-3 shadow-sm hover:shadow-soft"
              >
                <span className="w-7 h-7 rounded-lg bg-brand-accentSoft dark:bg-surface-card flex items-center justify-center text-brand-accent">
                  <IconShield className="w-4 h-4" />
                </span>
                <span className="flex items-center justify-between gap-1 text-[11px] font-semibold text-brand-primary">
                  <span className="leading-snug">Why PulseCRM</span>
                  <svg
                    className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </span>
              </button>
            </div>

            {/* Card Footer */}
            <p className="mt-4 text-center text-[11px] text-ink-muted">
              &copy; 2026 PulseCRM &middot; All Rights Reserved &middot; v1.0
            </p>
          </div>
        </section>
      </main>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Reset your password"
        subtitle="Enter your email address to receive password reset instructions."
        titleId="forgot-password-title"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reset-email" className="block text-xs font-semibold text-ink-primary mb-1.5">
              Work Email
            </label>
            <input
              id="reset-email"
              type="email"
              value={resetEmail}
              onChange={(e) => {
                setResetEmail(e.target.value);
                setResetError('');
              }}
              placeholder="name@company.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm text-ink-primary focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none"
            />
            {resetError && (
              <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs text-[#C03A3E] dark:text-[#F2A4A6]">
                <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{resetError}</span>
              </p>
            )}
          </div>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="secondary" size="sm" onClick={() => setForgotOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Send Reset Link
            </Button>
          </div>
        </form>
      </Modal>

      {/* Info Modal for Bottom Quick-Info Tiles */}
      <Modal
        open={Boolean(activeInfo)}
        onClose={() => setInfoTopic(null)}
        title={activeInfo?.title || ''}
        subtitle={activeInfo?.subtitle || ''}
        titleId="login-info-title"
        maxWidthClass="max-w-md"
      >
        {activeInfo && (
          <div className="space-y-4">
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              {activeInfo.items.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-brand-accent shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="flex justify-end pt-2">
              <Button size="sm" onClick={() => setInfoTopic(null)}>
                Got it
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
