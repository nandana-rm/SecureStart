import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  LayoutDashboard,
  Globe,
  ShieldCheck,
  History,
  FileText,
  Settings,
  HelpCircle,
  LogOut,
  Shield,
  X,
  Radar,
} from 'lucide-react';
import UserAvatar from './UserAvatar';

export default function Sidebar({ mobileOpen = false, onCloseMobile = () => {} }) {
  const { user, logout } = useSecurity();
  const navigate = useNavigate();

  const navItems = [
    { name: 'Store Overview', path: '/dashboard', icon: LayoutDashboard },
    { name: 'My Websites', path: '/websites', icon: Globe },
    { name: 'Attack Surface', path: '/attack-surface', icon: Radar },
    { name: 'Security Checkup', path: '/scans', icon: ShieldCheck },
    { name: 'Checkup History', path: '/history', icon: History },
    { name: 'Reports & Audits', path: '/reports', icon: FileText },
  ];

  const secondaryItems = [
    { name: 'Settings', path: '/settings', icon: Settings },
    { name: 'Help & Guides', path: '/support', icon: HelpCircle },
  ];

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      {/* Top Logo */}
      <div>
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.06]">
          <NavLink
            to="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 group"
          >
            <div className="w-8 h-8 rounded-lg bg-lavender/10 border border-lavender/25 flex items-center justify-center text-lavender shadow-sm group-hover:border-lavender/40 group-hover:shadow-card-glow transition">
              <Shield className="w-4 h-4 text-lavender" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[14px] tracking-tight text-white font-sans">
                  SecureStart
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-lavender/10 text-lavender border border-lavender/20">
                  v3.0
                </span>
              </div>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.06] transition"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary Navigation */}
        <div className="px-3 py-5 space-y-0.5">
          <div className="px-3 pb-2 text-[10px] font-semibold text-charcoal-400 uppercase tracking-wider">
            Store Management
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-white/[0.08] text-white font-semibold border border-white/[0.08] shadow-sm'
                      : 'text-charcoal-400 hover:text-white hover:bg-white/[0.03]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-lavender' : 'text-charcoal-400'}`} />
                    <span className="truncate">{item.name}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <div className="pt-5 px-3 pb-2 text-[10px] font-semibold text-charcoal-400 uppercase tracking-wider">
            Preferences
          </div>
          {secondaryItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-white/[0.08] text-white font-semibold border border-white/[0.08] shadow-sm'
                      : 'text-charcoal-400 hover:text-white hover:bg-white/[0.03]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-lavender' : 'text-charcoal-400'}`} />
                    <span className="truncate">{item.name}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </div>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-white/[0.06] bg-[#121319]">
        <div className="bg-charcoal-800/80 border border-white/[0.06] rounded-xl p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <UserAvatar user={user} size="md" />
            <div className="overflow-hidden">
              <h4 className="text-xs font-semibold text-white truncate leading-tight">
                {user?.name || 'Business Owner'}
              </h4>
              <p className="text-[10px] text-charcoal-400 truncate">
                {user?.company || user?.email || 'SecureStart Workspace'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              onCloseMobile();
              logout();
              navigate('/login');
            }}
            title="Sign Out"
            className="text-charcoal-400 hover:text-cyber-red p-1.5 rounded-lg hover:bg-white/[0.05] transition shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 bg-charcoal-850 border-r border-white/[0.06] flex-col justify-between shrink-0 h-screen sticky top-0 select-none z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-charcoal-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative w-64 max-w-[80vw] bg-charcoal-850 border-r border-white/[0.08] h-full flex flex-col justify-between z-10 shadow-modal animate-fade-in">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
