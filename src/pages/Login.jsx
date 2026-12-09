import React, { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import ModalDialog from '../components/ModalDialog';
import ThemeToggle from '../components/ThemeToggle';
import {
  IconAlertCircle,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMail,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  if (isAuthenticated) {
    return <Navigate to="/leads" replace />;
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
    if (authError) setAuthError('');
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: validateField('email', val) }));
    }
  };

  const handlePasswordChange = (e) => {
    const val = e.target.value;
    setPassword(val);
    if (authError) setAuthError('');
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

  const handleSubmit = (e) => {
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

    setAuthError('');
    setSubmitting(true);
    setTimeout(() => {
      const result = login({ email, password, rememberMe });
      setSubmitting(false);
      if (!result.ok) {
        setAuthError(result.error);
        if (passwordRef.current) passwordRef.current.focus();
        return;
      }
      showToast({
        title: `Welcome back, ${result.user.name}`,
        message: `Signed in as ${result.user.role}.`,
        type: 'success',
      });
      navigate('/leads', { replace: true });
    }, 280);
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

  return (
    <div className="min-h-screen relative overflow-hidden bg-surface-bg text-ink-primary flex flex-col theme-transition">
      {/* Decorative soft gradient shapes & subtle abstract illustration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -left-28 w-[440px] h-[440px] rounded-full bg-[#4F83CC]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -right-28 w-[420px] h-[420px] rounded-full bg-[#48B8A5]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-1/4 w-[360px] h-[360px] rounded-full bg-[#EAF3FC] dark:bg-[#4F83CC]/10 blur-3xl"
      />

      {/* Top minimal bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <BrandLogo size="lg" />
        <ThemeToggle />
      </header>

      {/* Centered Login Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="animate-fade-in w-full max-w-md rounded-3xl border border-line bg-surface-card shadow-card overflow-hidden relative">
          {/* Subtle top gradient illustration strip */}
          <div
            aria-hidden="true"
            className="h-28 relative overflow-hidden bg-gradient-to-br from-[#EAF3FC] via-[#F2F7FD] to-[#E6F7F4] dark:from-[#28374B] dark:via-[#243244] dark:to-[#22393E] border-b border-line"
          >
            <svg
              className="w-full h-full opacity-75"
              viewBox="0 0 420 112"
              fill="none"
              preserveAspectRatio="none"
            >
              <circle cx="56" cy="24" r="54" fill="#4F83CC" fillOpacity="0.14" />
              <circle cx="364" cy="92" r="64" fill="#48B8A5" fillOpacity="0.16" />
              <path
                d="M0 86C68 58 134 94 212 68C284 44 348 70 420 42V112H0V86Z"
                fill="#4F83CC"
                fillOpacity="0.09"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="p-3 rounded-2xl bg-surface-card/90 border border-line shadow-soft">
                <BrandLogo compact size="lg" />
              </div>
            </div>
          </div>

          {/* Login Form Body */}
          <div className="p-7 sm:p-9">
            <div className="text-center mb-7">
              <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-ink-primary">
                Welcome Back
              </h1>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-[#F5D0D1] bg-[#FDF0F0] dark:bg-[#D96B6E]/15 dark:border-[#D96B6E]/35 flex items-start gap-2 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]"
                >
                  <IconAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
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
                <div className="relative">
                  <IconMail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={email}
                    onChange={handleEmailChange}
                    onBlur={() => handleBlur('email')}
                    aria-invalid={Boolean(touched.email && errors.email)}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    placeholder="you@company.com"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                      touched.email && errors.email
                        ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                        : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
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
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-ink-primary mb-1.5"
                >
                  Password <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <IconLock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className={`w-full pl-10 pr-11 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
                      touched.password && errors.password
                        ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
                        : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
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

              {/* Remember me + Forgot password */}
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-brand-primary focus:ring-[#4F83CC]/30"
                  />
                  <span className="text-xs font-medium text-ink-secondary">Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetError('');
                    setForgotOpen(true);
                  }}
                  className="text-xs font-semibold text-brand-primary hover:text-brand-primaryHover hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting}
                className="btn-press w-full mt-2 py-3 px-4 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white font-semibold text-sm shadow-soft hover:shadow-card disabled:opacity-70 flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Forgot Password Modal (UI Only) */}
      <ModalDialog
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
            <button
              type="button"
              onClick={() => setForgotOpen(false)}
              className="btn-press px-4 py-2 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-xs font-semibold text-ink-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-press px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-xs font-semibold shadow-soft"
            >
              Send Reset Link
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
