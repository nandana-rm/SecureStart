import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { validateWebsiteUrl } from '../utils/urlValidator';
import {
  Shield,
  Globe,
  Lock,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
  ShieldCheck,
  FileCode,
} from 'lucide-react';
import Toast from '../components/Toast';

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, addWebsite, showToast } = useSecurity();

  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState(false);

  // Real-time validation feedback
  const validation = url.trim() ? validateWebsiteUrl(url) : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    setError('');

    if (!url.trim()) {
      setError('Please enter your website address to continue.');
      return;
    }

    // Strict URL and private address validation
    const check = validateWebsiteUrl(url);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await addWebsite(url);
      if (result && result.success) {
        showToast(`Website ${result.site.domain} registered! Redirecting to your dashboard...`, 'success');
        setTimeout(() => {
          navigate('/dashboard');
        }, 500);
      } else {
        setError(result?.error || 'Failed to register website. Please try again.');
        setIsSubmitting(false);
      }
    } catch (err) {
      setError(err.message || 'An unexpected error occurred during website registration.');
      setIsSubmitting(false);
    }
  };

  const handleSelectSample = (sampleUrl) => {
    setUrl(sampleUrl);
    setError('');
    setTouched(true);
  };

  return (
    <div className="min-h-screen bg-charcoal-900 text-charcoal-100 flex flex-col justify-between p-4 sm:p-6 lg:p-8 relative selection:bg-lavender/30">
      {/* Top Header / Brand Bar */}
      <header className="max-w-4xl mx-auto w-full flex items-center justify-between pb-6 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shadow-card-glow">
            <Shield className="w-4 h-4 text-lavender" />
          </div>
          <div>
            <span className="font-extrabold text-base tracking-tight text-white font-sans">
              SecureStart
            </span>
            <span className="text-[10px] text-charcoal-400 block font-medium">
              Store Security Onboarding
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-charcoal-400 hidden sm:inline">
            Logged in as <strong className="text-white">{user?.name || 'Store Owner'}</strong>
          </span>
          <span className="spectra-pill bg-lavender/10 text-lavender border border-lavender/25 text-[11px] font-bold">
            Step 1 of 2
          </span>
        </div>
      </header>

      {/* Main Onboarding Stage */}
      <main className="max-w-2xl mx-auto w-full my-auto py-8">
        <div className="space-y-6">
          {/* Welcoming Heading & Subtitle */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-semibold text-lavender mb-1">
              <Sparkles className="w-3.5 h-3.5 text-lavender" />
              <span>Initial Setup & Domain Registration</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Let's secure your website.
            </h1>
            <p className="text-xs sm:text-sm text-charcoal-300 max-w-lg mx-auto leading-relaxed">
              Register your online store or business domain to begin your personalized security assessment and checkout protection.
            </p>
          </div>

          {/* Ethical Verification Requirement Notice */}
          <div className="linear-card p-4 flex items-start gap-3 bg-charcoal-850/90 border border-white/[0.07]">
            <div className="w-7 h-7 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0 mt-0.5">
              <Info className="w-3.5 h-3.5" />
            </div>
            <div className="text-xs text-charcoal-300 leading-relaxed">
              <span className="font-semibold text-white block mb-0.5">
                Why must you register and verify your website first?
              </span>
              SecureStart enforces strict ethical security standards. You must register and verify domain ownership before running security assessments to protect web businesses and prevent unauthorized scans.
            </div>
          </div>

          {/* Primary Registration Form */}
          <div className="linear-card p-6 sm:p-7 shadow-modal space-y-5 border border-white/[0.08]">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-white uppercase tracking-wider mb-2">
                  Enter Website or Store Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-charcoal-400">
                    <Globe className="w-4 h-4 text-lavender" />
                  </div>
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="https://yourwebsite.com"
                    autoFocus
                    className={`w-full bg-charcoal-900 border ${
                      error
                        ? 'border-cyber-red/60 focus:border-cyber-red'
                        : 'border-white/[0.1] focus:border-lavender'
                    } rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder-charcoal-500 font-mono tracking-tight focus:outline-none transition-all shadow-inner`}
                  />
                </div>

                {/* Validation Domain Preview */}
                {validation?.valid && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-cyber-green font-medium animate-fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Public target recognized:</span>
                    <strong className="text-white font-mono">{validation.domain}</strong>
                    <span className="text-[10px] text-charcoal-400 font-normal">({validation.url})</span>
                  </div>
                )}

                {/* Error Banner */}
                {error && (
                  <div className="mt-2.5 p-3 rounded-xl bg-cyber-red/10 border border-cyber-red/25 flex items-start gap-2 text-xs text-cyber-red animate-fade-in">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{error}</span>
                  </div>
                )}
              </div>

              {/* Sample Chips */}
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] text-charcoal-400">
                <span>Quick demo examples:</span>
                {['https://shopnova.in', 'https://urbanthreads.store', 'https://freshbasket.co.in'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className="px-2.5 py-0.5 rounded-lg bg-charcoal-800 hover:bg-white/[0.06] border border-white/[0.06] hover:border-lavender/40 text-charcoal-300 hover:text-white font-mono text-[10px] transition"
                  >
                    {sample.replace('https://', '')}
                  </button>
                ))}
              </div>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs sm:text-sm shadow-card-glow flex items-center justify-center gap-2 transition disabled:opacity-50 mt-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-charcoal-950 border-t-transparent rounded-full animate-spin"></div>
                    <span>Registering Website & Generating Token...</span>
                  </>
                ) : (
                  <>
                    <span>Register Website & Continue to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* 3 Step Onboarding Flow Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="linear-card p-3.5 bg-charcoal-850/60 border border-white/[0.05] space-y-1">
              <div className="flex items-center gap-2 text-lavender font-bold text-xs">
                <Globe className="w-3.5 h-3.5" />
                <span>1. Register Store</span>
              </div>
              <p className="text-[11px] text-charcoal-400 leading-snug">
                Enter your live domain to generate a cryptographically unique verification token.
              </p>
            </div>

            <div className="linear-card p-3.5 bg-charcoal-850/60 border border-white/[0.05] space-y-1">
              <div className="flex items-center gap-2 text-peach font-bold text-xs">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>2. Confirm Ownership</span>
              </div>
              <p className="text-[11px] text-charcoal-400 leading-snug">
                Add a DNS TXT record or upload an HTML token file in under 2 minutes.
              </p>
            </div>

            <div className="linear-card p-3.5 bg-charcoal-850/60 border border-white/[0.05] space-y-1">
              <div className="flex items-center gap-2 text-cyber-green font-bold text-xs">
                <Sparkles className="w-3.5 h-3.5" />
                <span>3. Checkup & Fix</span>
              </div>
              <p className="text-[11px] text-charcoal-400 leading-snug">
                Run automated non-destructive scans and receive AI step-by-step fix guides.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-4xl mx-auto w-full pt-6 border-t border-white/[0.06] text-center text-xs text-charcoal-400">
        SecureStart Assessment Engine • Non-destructive passive checks for small business stores
      </footer>

      <Toast />
    </div>
  );
}
