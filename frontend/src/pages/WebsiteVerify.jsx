import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { isApprovedLocalTarget } from '../utils/urlValidator';
import {
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  ShieldAlert,
  RotateCcw,
  Play,
  CheckCircle2,
  Lock,
  Globe,
  Cpu,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';

export default function WebsiteVerify() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { websites, verifyWebsite, showToast } = useSecurity();

  const site =
    websites.find((w) => w.website_id === id) ||
    websites.find((w) => !w.is_verified) ||
    websites[0];

  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [activeCheckStep, setActiveCheckStep] = useState(0);
  const [verificationError, setVerificationError] = useState(null);
  const [showFutureMethods, setShowFutureMethods] = useState(false);

  const verificationToken = site?.verification_token || 'securestart-verify=token-pending';

  const pipelineSteps = [
    {
      id: 1,
      title: 'URL Normalization & Scheme Check',
      desc: 'Validates HTTP/HTTPS format and strips unsafe query/path segments.',
    },
    {
      id: 2,
      title: 'SSRF & Private Network Boundary Filter',
      desc: 'Blocks arbitrary localhost ports, RFC 1918 private IPs, and internal hosts.',
    },
    {
      id: 3,
      title: 'Developer-Controlled Allowlist Check',
      desc: 'Confirms URL matches an authorized target registered in backend configuration.',
    },
    {
      id: 4,
      title: 'Audit Trail & Reconnaissance Unlock',
      desc: 'Marks website Verified and unlocks Attack Surface Mapping & Security Scanning.',
    },
  ];

  const handleCopy = () => {
    navigator.clipboard?.writeText(verificationToken);
    setCopied(true);
    showToast('Verification token copied to clipboard', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerifyAllowlist = async () => {
    if (!site) return;
    setVerifying(true);
    setVerificationError(null);

    for (let step = 1; step <= 4; step += 1) {
      setActiveCheckStep(step);
      await new Promise((r) => setTimeout(r, 260));
    }

    const res = await verifyWebsite(site.website_id, 'allowlist', false);
    setVerifying(false);

    if (res.success) {
      setTimeout(() => {
        navigate('/websites');
      }, 900);
    } else {
      setActiveCheckStep(0);
      setVerificationError(
        res.message ||
          `Verification rejected for ${site.url}. Only approved local test targets are permitted in this prototype.`
      );
    }
  };

  if (!site) {
    return (
      <div className="max-w-2xl mx-auto linear-card p-8 text-center space-y-3 animate-fade-in">
        <Globe className="w-8 h-8 text-lavender mx-auto" />
        <h2 className="text-base font-bold text-white">No Website Selected</h2>
        <p className="text-xs text-charcoal-400">
          Register a website first before running verification.
        </p>
        <Link
          to="/websites"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-lavender text-charcoal-950 font-bold text-xs"
        >
          Go to My Websites
        </Link>
      </div>
    );
  }

  const inAllowlist = isApprovedLocalTarget(site.url);

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Top Breadcrumb & Header */}
      <div>
        <Link
          to="/websites"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-400 hover:text-white transition mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Websites
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-white tracking-tight">
              Website Target Verification
            </h2>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Target URL:{' '}
              <span className="text-lavender font-mono font-semibold">{site.url}</span>
            </p>
          </div>

          <div>
            {site.is_verified ? (
              <span className="spectra-pill bg-cyber-green/12 text-cyber-green border border-cyber-green/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-green shadow-[0_0_6px_#10B981]" />
                Verified &amp; Unlocked
              </span>
            ) : verificationError ? (
              <span className="spectra-pill bg-cyber-red/12 text-cyber-red border border-cyber-red/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-red" />
                Verification Rejected
              </span>
            ) : (
              <span className="spectra-pill bg-cyber-amber/12 text-cyber-amber border border-cyber-amber/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber animate-pulse" />
                Awaiting Verification
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Prototype Allowlist Gatekeeper Notice */}
      <div className="linear-card p-4 sm:p-5 bg-gradient-to-r from-charcoal-850 via-charcoal-850 to-lavender/[0.07] border border-white/[0.08] flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="text-xs text-charcoal-300 leading-relaxed space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">Developer-Controlled Allowlist Gatekeeper</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lavender/10 text-lavender border border-lavender/20">
              F-1.3 Active
            </span>
          </div>
          <p className="text-charcoal-400">
            To guarantee safe, ethical scanning in the local prototype, the backend verifies exact target URLs and ports against the approved allowlist while strictly blocking arbitrary localhost ports, private IP ranges, and internal networks.
          </p>
        </div>
      </div>

      {/* Error Feedback Banner */}
      {verificationError && (
        <div className="p-4 rounded-2xl bg-cyber-red/10 border border-cyber-red/25 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-white block mb-0.5">Allowlist Verification Blocked</span>
              <p className="text-charcoal-300 leading-relaxed">{verificationError}</p>
            </div>
          </div>
          <button
            onClick={handleVerifyAllowlist}
            className="px-3 py-1.5 rounded-xl bg-cyber-red hover:bg-rose-600 text-white font-bold text-xs shrink-0 inline-flex items-center gap-1.5 transition self-start sm:self-auto"
          >
            <RotateCcw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {/* Interactive 4-Step Verification Pipeline */}
      <div className="linear-card p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-3.5">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-lavender" />
            <h3 className="text-sm font-bold text-white">Verification Pipeline</h3>
          </div>
          <span className="text-[11px] font-mono text-charcoal-400">
            Target: {site.domain}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pipelineSteps.map((step) => {
            const isComplete = site.is_verified || activeCheckStep >= step.id;
            const isCurrent = verifying && activeCheckStep === step.id;
            return (
              <div
                key={step.id}
                className={`p-3.5 rounded-xl border transition-all duration-200 ${
                  isComplete
                    ? 'bg-cyber-green/[0.07] border-cyber-green/25'
                    : isCurrent
                    ? 'bg-lavender/10 border-lavender/35'
                    : 'bg-charcoal-900/75 border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
                    Stage 0{step.id}
                  </span>
                  {isComplete ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyber-green" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-charcoal-600" />
                  )}
                </div>
                <div className="text-xs font-bold text-white">{step.title}</div>
                <p className="text-[11px] text-charcoal-400 mt-0.5 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* Assigned Verification Token */}
        <div className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Assigned Verification Token
            </span>
            <span className="text-[10px] text-charcoal-400">
              {inAllowlist ? 'Eligible for Local Allowlist' : 'Public / Non-Allowlist Target'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={verificationToken}
              className="w-full bg-charcoal-950 border border-white/[0.07] rounded-lg px-3 py-1.5 font-mono text-xs text-lavender select-all focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg bg-charcoal-800 hover:bg-charcoal-750 border border-white/[0.08] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-cyber-green" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        {/* Action Row */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[11px] text-charcoal-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-lavender shrink-0" />
            <span>Verification is logged in the security audit trail.</span>
          </div>

          <div className="flex items-center gap-2.5">
            {site.is_verified ? (
              <button
                onClick={() => navigate('/scans')}
                className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow inline-flex items-center gap-1.5 transition"
              >
                <Play className="w-3.5 h-3.5 fill-charcoal-950" /> Proceed to Security Scan
              </button>
            ) : (
              <button
                onClick={handleVerifyAllowlist}
                disabled={verifying}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {verifying ? 'Verifying Against Allowlist...' : 'Verify Website Now'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Reserved Future Verification Methods (Informational Only) */}
      <div className="linear-card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFutureMethods(!showFutureMethods)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition"
        >
          <div>
            <span className="text-xs font-bold text-white">
              Reserved Production Verification Methods (DNS TXT &amp; HTML File)
            </span>
            <p className="text-[11px] text-charcoal-400">
              Reserved for future public deployment — localhost prototype uses backend allowlist verification.
            </p>
          </div>
          {showFutureMethods ? (
            <ChevronUp className="w-4 h-4 text-charcoal-400 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-charcoal-400 shrink-0" />
          )}
        </button>

        {showFutureMethods && (
          <div className="px-5 pb-5 pt-2 border-t border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-3.5 space-y-1.5">
              <div className="font-bold text-white">Option A: DNS TXT Record (Reserved)</div>
              <p className="text-[11px] text-charcoal-400">
                Public domains add a TXT record containing:
              </p>
              <code className="block text-[11px] font-mono text-lavender bg-charcoal-950 p-2 rounded-lg border border-white/[0.05] break-all">
                securestart-verify={verificationToken}
              </code>
            </div>

            <div className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-3.5 space-y-1.5">
              <div className="font-bold text-white">Option B: Hosted HTML Token File (Reserved)</div>
              <p className="text-[11px] text-charcoal-400">
                Public domains serve the token at:
              </p>
              <code className="block text-[11px] font-mono text-peach bg-charcoal-950 p-2 rounded-lg border border-white/[0.05] break-all">
                {site.url}/.well-known/securestart-verify.txt
              </code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
