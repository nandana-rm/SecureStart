import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  User,
  Lock,
  Bell,
  Save,
} from 'lucide-react';

export default function Settings() {
  const { user, setUser, logout, showToast } = useSecurity();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || 'Viya Pinto');
  const [email, setEmail] = useState(user?.email || 'viya@securestart.com');
  const [company, setCompany] = useState(user?.company || 'Nova Retail Solutions');

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const [emailScanComplete, setEmailScanComplete] = useState(true);
  const [emailCriticalAlert, setEmailCriticalAlert] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  const handleProfileSave = (e) => {
    e.preventDefault();
    setUser((prev) => ({ ...prev, name, email, company }));
    showToast('Profile information updated successfully', 'success');
  };

  const handlePasswordSave = (e) => {
    e.preventDefault();
    if (!newPass || !confirmPass) {
      showToast('Please enter new password', 'error');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('New passwords do not match', 'error');
      return;
    }
    setCurrentPass('');
    setNewPass('');
    setConfirmPass('');
    showToast('Password changed successfully', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="pb-2 border-b border-white/[0.06]">
        <h2 className="text-xl font-bold text-white tracking-tight">Account & Platform Settings</h2>
        <p className="text-xs text-charcoal-400 mt-0.5">
          Manage your organization profile, security credentials, and alert notifications.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Profile Card */}
        <div className="linear-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">Organization Profile</h3>
              <p className="text-[11px] text-charcoal-400">Account holder credentials</p>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-3 pt-1">
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                Organization / Company
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <button
              type="submit"
              className="mt-1 px-3.5 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow transition flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>
          </form>
        </div>

        {/* Password Card */}
        <div className="linear-card p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-peach/10 border border-peach/25 flex items-center justify-center text-peach shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">Security & Password</h3>
              <p className="text-[11px] text-charcoal-400">Update account password</p>
            </div>
          </div>

          <form onSubmit={handlePasswordSave} className="space-y-3 pt-1">
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                Current Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={currentPass}
                onChange={(e) => setCurrentPass(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                New Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-charcoal-400 uppercase tracking-wider mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
              />
            </div>
            <button
              type="submit"
              className="mt-1 px-3.5 py-2 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow transition flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" /> Update Password
            </button>
          </form>
        </div>

        {/* Notifications Card */}
        <div className="linear-card p-5 space-y-3 md:col-span-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-cyber-green/10 border border-cyber-green/25 flex items-center justify-center text-cyber-green shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white">Notification Preferences</h3>
              <p className="text-[11px] text-charcoal-400">Choose how and when SecureStart notifies your team</p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-charcoal-900/80 border border-white/[0.05]">
              <div>
                <span className="font-semibold text-white text-xs block">Scan Completion Alerts</span>
                <span className="text-[11px] text-charcoal-400">Receive notification when an automated scan finishes</span>
              </div>
              <input
                type="checkbox"
                checked={emailScanComplete}
                onChange={(e) => setEmailScanComplete(e.target.checked)}
                className="h-4 w-4 rounded bg-charcoal-900 border-charcoal-700 text-lavender focus:ring-lavender"
              />
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-charcoal-900/80 border border-white/[0.05]">
              <div>
                <span className="font-semibold text-white text-xs block">Critical / High Severity Finding Alerts</span>
                <span className="text-[11px] text-charcoal-400">Instant notification when high-risk exposures are detected</span>
              </div>
              <input
                type="checkbox"
                checked={emailCriticalAlert}
                onChange={(e) => setEmailCriticalAlert(e.target.checked)}
                className="h-4 w-4 rounded bg-charcoal-900 border-charcoal-700 text-lavender focus:ring-lavender"
              />
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-charcoal-900/80 border border-white/[0.05]">
              <div>
                <span className="font-semibold text-white text-xs block">Weekly Security Digest</span>
                <span className="text-[11px] text-charcoal-400">Telemetry summary across all monitored domains</span>
              </div>
              <input
                type="checkbox"
                checked={weeklyDigest}
                onChange={(e) => setWeeklyDigest(e.target.checked)}
                className="h-4 w-4 rounded bg-charcoal-900 border-charcoal-700 text-lavender focus:ring-lavender"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
