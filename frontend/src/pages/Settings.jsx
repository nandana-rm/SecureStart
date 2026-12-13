import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { User, Bell, LogOut } from 'lucide-react';

export default function Settings() {
  const { user, logout, showToast } = useSecurity();
  const navigate = useNavigate();

  const [notifyScanComplete, setNotifyScanComplete] = useState(true);
  const [notifyHighSeverity, setNotifyHighSeverity] = useState(true);

  const handleToggle = (setter, current, label) => {
    setter(!current);
    showToast(`${label} ${!current ? 'enabled' : 'disabled'} for this session`, 'info');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-xs text-charcoal-400 mt-1">
          Account information and application preferences.
        </p>
      </div>

      {/* Account Information */}
      <div className="linear-card p-5 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.06]">
          <User className="w-4 h-4 text-lavender" />
          <h2 className="text-sm font-semibold text-white">Account Profile</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-charcoal-400 mb-1">Name</p>
            <p className="font-medium text-white">{user?.name || 'Not signed in'}</p>
          </div>
          <div>
            <p className="text-charcoal-400 mb-1">Email</p>
            <p className="font-medium text-white">{user?.email || '—'}</p>
          </div>
          <div>
            <p className="text-charcoal-400 mb-1">Authentication Method</p>
            <p className="font-medium text-white">
              {user?.isGoogleAuth ? 'Google Sign-In (Supabase)' : 'Email & Password'}
            </p>
          </div>
          <div>
            <p className="text-charcoal-400 mb-1">Role</p>
            <p className="font-medium text-white capitalize">{user?.role || 'User'}</p>
          </div>
        </div>
      </div>

      {/* Application Preferences */}
      <div className="linear-card p-5 space-y-3">
        <div className="flex items-center gap-2.5 pb-3 border-b border-white/[0.06]">
          <Bell className="w-4 h-4 text-lavender" />
          <h2 className="text-sm font-semibold text-white">Application Preferences</h2>
        </div>

        <label className="flex items-center justify-between p-3 rounded-xl bg-[#15161d] border border-white/[0.05] cursor-pointer text-xs">
          <div>
            <span className="font-medium text-white block">Scan completion notifications</span>
            <span className="text-[11px] text-charcoal-400">
              Show a workspace alert when a security scan finishes
            </span>
          </div>
          <input
            type="checkbox"
            checked={notifyScanComplete}
            onChange={() => handleToggle(setNotifyScanComplete, notifyScanComplete, 'Scan completion notifications')}
            className="h-4 w-4 accent-lavender"
          />
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl bg-[#15161d] border border-white/[0.05] cursor-pointer text-xs">
          <div>
            <span className="font-medium text-white block">High severity alerts</span>
            <span className="text-[11px] text-charcoal-400">
              Highlight High or Critical findings in the dashboard
            </span>
          </div>
          <input
            type="checkbox"
            checked={notifyHighSeverity}
            onChange={() => handleToggle(setNotifyHighSeverity, notifyHighSeverity, 'High severity alerts')}
            className="h-4 w-4 accent-lavender"
          />
        </label>
      </div>

      {/* Session Action */}
      <div className="linear-card p-5 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Session</h2>
          <p className="text-xs text-charcoal-400 mt-0.5">Sign out of your SecureStart workspace</p>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="px-4 py-2 rounded-xl bg-cyber-red/12 hover:bg-cyber-red/20 border border-cyber-red/25 text-cyber-red font-semibold text-xs inline-flex items-center gap-1.5 transition"
        >
          <LogOut className="w-3.5 h-3.5" /> Log out
        </button>
      </div>
    </div>
  );
}
