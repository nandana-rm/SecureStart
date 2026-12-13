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
  Globe,
  Loader2,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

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
  const [verificationError, setVerificationError] = useState(null);

  const verificationToken = site?.verification_token || '';

  const handleCopy = () => {
    if (!verificationToken) return;
    navigator.clipboard?.writeText(verificationToken);
    setCopied(true);
    showToast('Verification token copied', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerifyAllowlist = async () => {
    if (!site) return;
    setVerifying(true);
    setVerificationError(null);

    const res = await verifyWebsite(site.website_id, 'allowlist');
    setVerifying(false);

    if (res.success) {
      navigate('/websites');
    } else {
      setVerificationError(
        res.message || `Verification rejected for ${site.url}. Only approved test targets are permitted.`
      );
    }
  };

  if (!site) {
    return (
      <div className="max-w-xl mx-auto linear-card p-8 text-center space-y-3 animate-fade-in">
        <Globe className="w-7 h-7 text-lavender mx-auto" />
        <h2 className="text-sm font-semibold text-white">No website selected</h2>
        <p className="text-xs text-charcoal-400">
          Add a website first before verifying it.
        </p>
        <Link
          to="/websites"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-lavender text-[#13141a] font-semibold text-xs"
        >
          Back to My Websites
        </Link>
      </div>
    );
  }

  const inAllowlist = isApprovedLocalTarget(site.url);

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-fade-in">
      <Link
        to="/websites"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-charcoal-400 hover:text-white transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Websites
      </Link>

      <div className="linear-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Verify Website</h1>
            <p className="text-xs text-charcoal-400 font-mono mt-1">{site.url}</p>
          </div>
          <StatusBadge status={site.is_verified} type="verification" />
        </div>

        <p className="text-xs text-charcoal-300 leading-relaxed">
          SecureStart only scans websites approved by the backend allowlist. Verify this address to unlock Attack Surface mapping and security scanning.
        </p>

        {verificationToken && (
          <div className="bg-[#15161d] border border-white/[0.06] rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-charcoal-400">Verification Token</span>
              <button
                type="button"
                onClick={handleCopy}
                className="text-[11px] text-lavender hover:underline inline-flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <code className="block text-xs font-mono text-white break-all">
              {verificationToken}
            </code>
          </div>
        )}

        {verificationError && (
          <div className="p-3.5 rounded-xl bg-cyber-red/10 border border-cyber-red/25 text-xs text-charcoal-200 flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
            <span>{verificationError}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-charcoal-400">
            {inAllowlist ? 'Approved local test target' : 'Target status checked on backend'}
          </span>

          {site.is_verified ? (
            <Link
              to="/scans"
              className="px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs transition"
            >
              Go to Security Scans
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleVerifyAllowlist}
              disabled={verifying}
              className="px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-2 transition disabled:opacity-50"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Verify Website
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
