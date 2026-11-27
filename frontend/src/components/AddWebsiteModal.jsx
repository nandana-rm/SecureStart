import React, { useState } from 'react';
import { useSecurity } from '../context/SecurityContext';
import { validateWebsiteUrl } from '../utils/urlValidator';
import { Globe, X, Plus, ShieldAlert, Sparkles, AlertTriangle } from 'lucide-react';

export default function AddWebsiteModal({ isOpen, onClose }) {
  const { addWebsite } = useSecurity();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!url.trim()) {
      setError('Please provide a website URL.');
      return;
    }

    const check = validateWebsiteUrl(url);
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setLoading(true);
    const result = await addWebsite(url);
    setLoading(false);

    if (result && result.success) {
      setUrl('');
      onClose();
    } else {
      setError(result?.error || 'Failed to add website.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-charcoal-850 border border-white/[0.08] w-full max-w-md rounded-2xl p-5 shadow-modal relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-charcoal-400 hover:text-white p-1 rounded-lg transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-3.5">
          <div className="w-8 h-8 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Add Monitored Asset</h3>
            <p className="text-[11px] text-charcoal-400">Register a new domain for non-destructive security auditing.</p>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-2.5 rounded-xl bg-cyber-red/10 border border-cyber-red/25 text-cyber-red text-xs flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
              Website Domain or URL
            </label>
            <input
              type="text"
              autoFocus
              placeholder="https://example.com or yourstore.in"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full bg-charcoal-900 border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender transition"
            />
            <p className="mt-1 text-[10px] text-charcoal-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-lavender" />
              Ownership token verification is required prior to initiating scans.
            </p>
          </div>

          <div className="bg-charcoal-900/80 border border-white/[0.05] rounded-xl p-3 text-xs text-charcoal-300 space-y-1">
            <span className="font-semibold text-white text-[11px] block">Verification Notice:</span>
            <p className="text-[10px] text-charcoal-400 leading-relaxed">
              To prevent unauthorized scans, SecureStart validates that you legitimately administer this domain via DNS TXT or HTML verification token.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-white/[0.08] text-xs font-semibold text-charcoal-300 hover:text-white hover:bg-white/[0.04] transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 text-xs font-bold shadow-card-glow flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" /> Add Website
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
