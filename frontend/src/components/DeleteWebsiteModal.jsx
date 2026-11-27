import React from 'react';
import { useSecurity } from '../context/SecurityContext';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export default function DeleteWebsiteModal({ isOpen, onClose, website }) {
  const { deleteWebsite } = useSecurity();

  if (!isOpen || !website) return null;

  const handleDelete = () => {
    deleteWebsite(website.website_id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-charcoal-850 border border-white/[0.08] w-full max-w-sm rounded-2xl p-5 shadow-modal relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-charcoal-400 hover:text-white p-1 rounded-lg transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-3.5">
          <div className="w-8 h-8 rounded-lg bg-cyber-red/10 border border-cyber-red/25 flex items-center justify-center text-cyber-red shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Delete Monitored Asset</h3>
            <p className="text-[11px] text-charcoal-400">Irreversible assessment data deletion.</p>
          </div>
        </div>

        <div className="bg-charcoal-900/90 border border-white/[0.05] rounded-xl p-3 mb-3.5">
          <p className="text-xs text-charcoal-300 leading-relaxed">
            Permanently remove <span className="font-bold text-white font-mono">{website.domain}</span>?
          </p>
          <ul className="mt-1.5 text-[10px] text-charcoal-400 list-disc list-inside space-y-0.5">
            <li>Deletes all historical vulnerability findings</li>
            <li>Removes generated executive PDF compliance reports</li>
          </ul>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-white/[0.08] text-xs font-semibold text-charcoal-300 hover:text-white hover:bg-white/[0.04] transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="px-4 py-1.5 rounded-lg bg-cyber-red hover:bg-rose-600 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Permanently
          </button>
        </div>
      </div>
    </div>
  );
}
