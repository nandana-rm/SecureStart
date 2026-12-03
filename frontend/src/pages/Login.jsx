import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { signInWithGoogle } from '../services/supabaseClient';
import {
  Shield,
  Lock,
  Mail,
  User,
  Building,
  Eye,
  EyeOff,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import Toast from '../components/Toast';

export default function Login() {
  const navigate = useNavigate();
  const { login, register, showToast } = useSecurity();

  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    try {
      setError('');
      setGoogleLoading(true);
      await signInWithGoogle();
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please check your Supabase configuration.');
      setGoogleLoading(false);
    }
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide both your business email and password.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const res = login(email, password);
      setLoading(false);
      if (res.success) {
        navigate('/dashboard');
      } else {
        setError(res.error);
      }
    }, 300);
  };

  const handleRegisterSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!name || !email || !password || !confirmPassword) {
      setError('All fields are required.');
      return;
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid business email address.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const res = register({ name, email, company, password });
      setLoading(false);
      if (res.success) {
        navigate('/dashboard');
      } else {
        setError(res.error);
      }
    }, 350);
  };


  const handleForgotPassword = (e) => {
    e.preventDefault();
    if (!resetEmail) return;
    showToast(`Password recovery link sent to ${resetEmail}`, 'success');
    setShowForgotPassword(false);
    setResetEmail('');
  };

  return (
    <div className="min-h-screen bg-charcoal-900 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 relative selection:bg-lavender/30">
      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="flex justify-center items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shadow-sm">
            <Shield className="w-5 h-5 text-lavender" />
          </div>
          <span className="font-extrabold text-xl tracking-tight text-white font-sans">
            SecureStart
          </span>
        </div>
        <p className="mt-1.5 text-center text-xs text-charcoal-400 font-medium">
          Website Security & Vulnerability Assessment Platform
        </p>

        {/* Auth Mode Toggle */}
        <div className="mt-5 flex bg-charcoal-850 p-1 rounded-xl border border-white/[0.06]">
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setError('');
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              !isRegister
                ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                : 'text-charcoal-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setError('');
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              isRegister
                ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                : 'text-charcoal-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>
      </div>

      <div className="mt-5 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="linear-card py-6 px-6 shadow-modal sm:px-8">
          {/* F-1.1: Single 'Continue with Google' button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 border border-white/[0.12] text-white font-medium text-xs flex items-center justify-center gap-2.5 transition shadow-sm hover:border-white/[0.25] disabled:opacity-50 mb-4"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            {googleLoading ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/[0.08]" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase">
              <span className="bg-charcoal-850 px-2 text-charcoal-400 font-bold tracking-wider">
                or sign in with email
              </span>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-2.5 rounded-xl bg-cyber-red/10 border border-cyber-red/25 text-cyber-red text-xs">
              {error}
            </div>
          )}

          {!isRegister ? (
            /* Sign In Form */
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Business Email
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="name@business.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotPassword(true)}
                    className="text-[10px] text-lavender hover:underline font-semibold"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-9 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-charcoal-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3.5 w-3.5 rounded bg-charcoal-900 border-charcoal-700 text-lavender focus:ring-lavender focus:ring-offset-charcoal-900"
                />
                <label htmlFor="remember-me" className="ml-2 block text-[11px] text-charcoal-400">
                  Keep me signed in
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow flex items-center justify-center gap-1.5 transition disabled:opacity-50 mt-1"
              >
                {loading ? 'Signing in...' : 'Sign In to Dashboard'}
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          ) : (
            /* Register Account Form */
            <form onSubmit={handleRegisterSubmit} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    required
                    placeholder="Dr. Samantha Smith"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Business Email
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="email"
                    required
                    placeholder="samantha@smithretail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Company / Store Name
                </label>
                <div className="relative">
                  <Building className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Smith Retail Solutions (Optional)"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="password"
                    required
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-3 pointer-events-none" />
                  <input
                    type="password"
                    required
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl pl-9 pr-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow flex items-center justify-center gap-1.5 transition disabled:opacity-50 mt-2"
              >
                {loading ? 'Creating Account...' : 'Register Account & Continue'}
                {!loading && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </form>
          )}


        </div>
      </div>

      {showForgotPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md">
          <div className="bg-charcoal-850 border border-white/[0.08] w-full max-w-xs rounded-2xl p-5 shadow-modal relative">
            <button
              onClick={() => setShowForgotPassword(false)}
              className="absolute top-3.5 right-3.5 text-charcoal-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-bold text-white mb-0.5">Reset Password</h3>
            <p className="text-[11px] text-charcoal-400 mb-3">
              Enter your registered business email to receive recovery instructions.
            </p>
            <form onSubmit={handleForgotPassword} className="space-y-2.5">
              <input
                type="email"
                required
                placeholder="name@business.com"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-lavender text-charcoal-950 font-bold text-xs shadow-card-glow"
              >
                Send Reset Link
              </button>
            </form>
          </div>
        </div>
      )}

      <Toast />
    </div>
  );
}
