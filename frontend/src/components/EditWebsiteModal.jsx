import React, { useState, useEffect, useMemo } from 'react';
import { useSecurity } from '../context/SecurityContext';
import { validateWebsiteUrl } from '../utils/urlValidator';
import { Pencil, X, Save, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function EditWebsiteModal({ isOpen, onClose, website }) {
  const { editWebsite } = useSecurity();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (website) {
      setUrl(website.url || '');
      setError('');
    }
  }, [website, isOpen]);

  const liveCheck = useMemo(() => {
    if (!url.trim()) return null;
    return validateWebsiteUrl(url);
  }, [url]);

  if (!isOpen || !website) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!url.trim()) {
      setError('Please enter a website URL.');
      return;
    }

    const check = validateWebsiteUrl(url);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    const result = await editWebsite(website.website_id, url);
    setLoading(false);

    if (result && result.success) {
      onClose();
    } else {
      setError(result?.error || 'Failed to update website.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-charcoal-850 border border-white/[0.09] w-full max-w-md rounded-2xl p-5 sm:p-6 shadow-modal relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-peach via-lavender to-cyber-purple" />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-charcoal-400 hover:text-white p-1 rounded-lg hover:bg-white/[0.06] transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 mb-4 pt-1">
          <div className="w-9 h-9 rounded-xl bg-peach/10 border border-peach/25 flex items-center justify-center text-peach shrink-0">
            <Pencil className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Edit Website Target</h3>
            <p className="text-[11px] text-charcoal-400">
              Update URL for <span className="text-white font-mono">{website.domain}</span>
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-3.5 p-2.5 rounded-xl bg-cyber-red/10 border border-cyber-red/25 text-cyber-red text-xs flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1.5">
              Target Website URL
            </label>
            <input
              type="text"
              autoFocus
              placeholder="http://localhost:5501 or https://example.com"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError('');
              }}
              className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs font-mono text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
            />

            {liveCheck && (
              <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                {liveCheck.valid ? (
                  <span className="inline-flex items-center gap-1.5 text-cyber-green font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Valid URL: <code className="font-mono text-white">{liveCheck.url}</code>
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-start gap-1.5 text-cyber-amber font-medium">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{liveCheck.error}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="bg-cyber-amber/10 border border-cyber-amber/25 rounded-xl p-3 text-xs text-charcoal-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-cyber-amber shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <span className="font-semibold text-white block mb-0.5">Verification Reset Notice</span>
              Saving a new URL automatically resets verification status to <span className="text-cyber-amber font-semibold">Unverified</span> and re-checks the allowlist before new scans can run.
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl border border-white/[0.08] text-xs font-semibold text-charcoal-300 hover:text-white hover:bg-white/[0.04] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 text-xs font-bold shadow-peach-glow flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {loading ? 'Saving...' : 'Save & Reset Verification'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
