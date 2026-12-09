import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Clock, Save, Wrench } from 'lucide-react';
import StatusBadge from './StatusBadge';

const MANUAL_OPTIONS = ['Pending', 'In Progress', 'Ready for Verification'];

const VERIFIED_BADGE_STYLES = {
  'Verified Resolved': 'bg-cyber-green/12 text-cyber-green border-cyber-green/25',
  'Still Detected': 'bg-cyber-red/12 text-cyber-red border-cyber-red/25',
  Unverified: 'bg-charcoal-800 text-charcoal-300 border-white/[0.08]',
};

/**
 * Displays decoupled Manual Developer Status vs Automated Scan Verification Status
 * for a Module 3 RemediationRecord.
 */
export default function RemediationTrackerCard({ record, onUpdate, saving = false }) {
  const [manualStatus, setManualStatus] = useState(record.manual_status || 'Pending');
  const [notes, setNotes] = useState(record.developer_notes || '');
  const [editingNotes, setEditingNotes] = useState(false);

  const verifiedStyle =
    VERIFIED_BADGE_STYLES[record.verified_status] || VERIFIED_BADGE_STYLES.Unverified;

  const handleStatusChange = async (newStatus) => {
    setManualStatus(newStatus);
    if (onUpdate) {
      await onUpdate(record.rem_id, { manual_status: newStatus });
    }
  };

  const handleSaveNotes = async () => {
    if (onUpdate) {
      await onUpdate(record.rem_id, { developer_notes: notes });
    }
    setEditingNotes(false);
  };

  return (
    <div className="bg-charcoal-900/80 border border-white/[0.06] rounded-xl p-4 space-y-3 hover:border-white/[0.12] transition">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={record.severity} type="severity" />
            <span className={`spectra-pill border text-[10px] font-bold flex items-center gap-1 ${verifiedStyle}`}>
              {record.verified_status === 'Verified Resolved' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : record.verified_status === 'Still Detected' ? (
                <AlertTriangle className="w-3 h-3" />
              ) : (
                <Clock className="w-3 h-3" />
              )}
              {record.verified_status}
            </span>
            <span className="text-[10px] font-mono text-charcoal-500">
              #{record.fingerprint_hash?.slice(0, 8)}
            </span>
          </div>
          <h4 className="text-xs font-bold text-white">{record.vuln_name}</h4>
        </div>

        {/* Manual Developer Status Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <Wrench className="w-3.5 h-3.5 text-lavender" />
          <select
            value={manualStatus}
            disabled={saving}
            onChange={(e) => handleStatusChange(e.target.value)}
            aria-label={`Manual status for ${record.vuln_name}`}
            className="bg-charcoal-800 border border-white/[0.08] text-white text-[11px] font-semibold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-lavender disabled:opacity-50"
          >
            {MANUAL_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Metadata & Developer Notes */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-charcoal-400 pt-2 border-t border-white/[0.05]">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            First detected:{' '}
            <strong className="text-charcoal-200">
              {record.first_detected_at
                ? new Date(record.first_detected_at).toLocaleDateString()
                : 'Just now'}
            </strong>
          </span>
          {record.latest_scan_status && (
            <span>
              Latest scan:{' '}
              <strong className="text-charcoal-200">{record.latest_scan_status}</strong>
            </span>
          )}
          {record.verified_resolved_at && (
            <span className="text-cyber-green">
              Verified resolved:{' '}
              <strong>{new Date(record.verified_resolved_at).toLocaleDateString()}</strong>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setEditingNotes((prev) => !prev)}
          className="text-lavender hover:text-white font-semibold transition"
        >
          {editingNotes ? 'Close Notes' : record.developer_notes ? 'Edit Dev Notes' : '+ Add Dev Notes'}
        </button>
      </div>

      {!editingNotes && record.developer_notes && (
        <p className="text-[11px] text-charcoal-300 bg-[#0d0e13] border border-white/[0.05] rounded-lg px-3 py-2">
          <span className="text-charcoal-500 font-semibold">Dev note: </span>
          {record.developer_notes}
        </p>
      )}

      {editingNotes && (
        <div className="space-y-2 pt-1">
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Record what configuration or code fix was applied..."
            className="w-full bg-[#0d0e13] border border-white/[0.08] rounded-lg p-2.5 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingNotes(false)}
              className="px-2.5 py-1 rounded-lg border border-white/[0.08] text-charcoal-300 text-[11px] font-semibold hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveNotes}
              className="px-3 py-1 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 text-[11px] font-bold flex items-center gap-1 transition disabled:opacity-50"
            >
              <Save className="w-3 h-3" /> Save Notes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
