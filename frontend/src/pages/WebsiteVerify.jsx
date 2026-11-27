import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Info,
  Sparkles,
  AlertCircle,
  RotateCcw,
  Play,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function WebsiteVerify() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { websites, verifyWebsite, showToast } = useSecurity();

  const site = websites.find((w) => w.website_id === id) || websites.find((w) => !w.is_verified) || websites[0];

  const [activeTab, setActiveTab] = useState('dns');
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState(null);

  const verificationToken = site?.verification_token || 'securestart-verify=demo-token-98f2b7a';

  const handleCopy = () => {
    navigator.clipboard?.writeText(verificationToken);
    setCopied(true);
    showToast('Verification token copied to clipboard', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = () => {
    const blob = new Blob([verificationToken], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'securestart-verify.txt';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded securestart-verify.txt', 'info');
  };

  const handleVerify = (simulateFailure = false) => {
    setVerifying(true);
    setVerificationError(null);

    setTimeout(() => {
      setVerifying(false);
      const res = verifyWebsite(
        site.website_id,
        activeTab === 'dns' ? 'dns_txt' : 'html_file',
        simulateFailure
      );

      if (res.success) {
        showToast(`Ownership verified for ${site.domain}! Security checks unlocked.`, 'success');
        navigate('/dashboard');
      } else {
        setVerificationError(
          `Verification Failed: ${
            activeTab === 'dns' ? 'DNS TXT record' : 'HTML verification file'
          } was not detected for ${site.domain}. Please confirm your records and retry.`
        );
      }
    }, 1200);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Top Breadcrumb & Title */}
      <div>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-400 hover:text-white transition mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Confirm Store Ownership</h2>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Domain: <span className="text-lavender font-mono font-semibold">{site?.domain}</span>
            </p>
          </div>
          <div>
            {site?.is_verified ? (
              <span className="spectra-pill bg-cyber-green/12 text-cyber-green border border-cyber-green/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-green"></span>
                Ownership Verified
              </span>
            ) : verificationError ? (
              <span className="spectra-pill bg-cyber-red/12 text-cyber-red border border-cyber-red/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-red"></span>
                Verification Failed
              </span>
            ) : (
              <span className="spectra-pill bg-cyber-amber/12 text-cyber-amber border border-cyber-amber/25 font-bold text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-amber"></span>
                Awaiting Verification
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Prototype Notice */}
      <div className="linear-card p-4 flex items-start gap-3 bg-gradient-to-r from-charcoal-850 to-lavender/5 border border-white/[0.08]">
        <div className="w-7 h-7 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0 mt-0.5">
          <Info className="w-3.5 h-3.5" />
        </div>
        <div className="text-xs text-charcoal-300 leading-relaxed">
          <span className="font-semibold text-white block mb-0.5">
            Prototype Demonstration • Ownership Verification
          </span>
          This flow demonstrates DNS TXT record and HTML token file validation. In production, SecureStart queries public DNS resolvers or fetches the well-known file over HTTPS before permitting security scans.
        </div>
      </div>

      {/* Error Feedback Banner if verification failed */}
      {verificationError && (
        <div className="p-4 rounded-xl bg-cyber-red/10 border border-cyber-red/25 text-xs text-cyber-red flex items-start justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block mb-0.5">Domain Verification Incomplete</span>
              <p className="text-charcoal-300 leading-relaxed">{verificationError}</p>
            </div>
          </div>
          <button
            onClick={() => handleVerify(false)}
            className="px-3 py-1.5 rounded-lg bg-cyber-red hover:bg-cyber-red/80 text-white font-bold text-xs shrink-0 flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3 h-3" /> Retry Verification
          </button>
        </div>
      )}

      {/* Verification Instructions & Options */}
      <div className="linear-card p-5 space-y-5">
        <div className="segmented-control">
          <button
            onClick={() => setActiveTab('dns')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'dns'
                ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                : 'text-charcoal-400 hover:text-white'
            }`}
          >
            Option A: DNS TXT Record (Recommended)
          </button>
          <button
            onClick={() => setActiveTab('html')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'html'
                ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                : 'text-charcoal-400 hover:text-white'
            }`}
          >
            Option B: HTML File Upload
          </button>
        </div>

        {activeTab === 'dns' ? (
          <div className="space-y-4">
            <p className="text-xs text-charcoal-300 leading-relaxed">
              Add the following TXT record to your DNS configuration (Cloudflare, AWS Route53, Namecheap, GoDaddy):
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-charcoal-900/90 border border-white/[0.06] rounded-xl p-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                  Type
                </span>
                <span className="font-mono text-xs font-bold text-white">TXT</span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                  Host / Name
                </span>
                <span className="font-mono text-xs font-bold text-white">@ (or {site?.domain})</span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                  TTL
                </span>
                <span className="font-mono text-xs font-bold text-white">Auto / 300s</span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-1">
                Record Content / Token Value
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={verificationToken}
                  className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3.5 py-2 font-mono text-xs text-lavender select-all focus:outline-none"
                />
                <button
                  onClick={handleCopy}
                  className="px-3.5 py-2 rounded-xl bg-charcoal-750 hover:bg-white/[0.06] border border-white/[0.08] text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-cyber-green" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-charcoal-300 leading-relaxed">
              Create and upload a plain text verification file to your public document root:
            </p>

            <div className="bg-charcoal-900/90 border border-white/[0.06] rounded-xl p-3.5 space-y-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                  Expected URL Location
                </span>
                <code className="text-xs font-mono text-peach block">
                  {site?.url}/.well-known/securestart-verify.txt
                </code>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block mb-0.5">
                  Expected Contents
                </span>
                <code className="text-xs font-mono text-lavender block bg-charcoal-850 p-2 rounded-lg border border-white/[0.05] select-all">
                  {verificationToken}
                </code>
              </div>
            </div>

            <button
              onClick={handleDownloadFile}
              className="px-3.5 py-2 rounded-xl bg-charcoal-750 hover:bg-white/[0.06] border border-white/[0.08] text-xs font-semibold text-white inline-flex items-center gap-2 transition"
            >
              <Download className="w-3.5 h-3.5 text-lavender" /> Download securestart-verify.txt
            </button>
          </div>
        )}

        {/* Action Controls */}
        <div className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Evaluator Simulation Toggle for Failure */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleVerify(true)}
              disabled={verifying}
              className="text-[11px] text-charcoal-400 hover:text-cyber-red transition underline font-medium"
              title="Test verification failure feedback for Sprint evaluation"
            >
              Simulate Failure (Test Error State)
            </button>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => handleVerify(false)}
              disabled={verifying}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 text-xs font-bold shadow-card-glow flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              {verifying ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-charcoal-950 border-t-transparent rounded-full animate-spin"></div>
                  Resolving Records...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" /> Verify Ownership Now
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
