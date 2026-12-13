import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  LayoutDashboard,
  Globe,
  Radar,
  ShieldCheck,
  History,
  FileText,
  Settings,
  LogOut,
  Shield,
  X,
} from 'lucide-react';

export default function Sidebar({ mobileOpen = false, onCloseMobile = () => {} }) {
  const { user, logout } = useSecurity();
  const navigate = useNavigate();

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { name: 'My Websites', path: '/websites', icon: Globe },
    { name: 'Attack Surface', path: '/attack-surface', icon: Radar },
    { name: 'Security Scans', path: '/scans', icon: ShieldCheck },
    { name: 'Scan History', path: '/history', icon: History },
    { name: 'Reports', path: '/reports', icon: FileText },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  const handleLogout = () => {
    onCloseMobile();
    logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      {/* Brand + Navigation */}
      <div>
        <div className="h-16 px-6 flex items-center justify-between">
          <NavLink
            to="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5"
          >
            <div className="w-8 h-8 rounded-xl bg-lavender/15 border border-lavender/25 flex items-center justify-center text-lavender">
              <Shield className="w-4 h-4 text-lavender" />
            </div>
            <span className="font-bold text-[15px] tracking-tight text-white">
              SecureStart
            </span>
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

        <nav className="px-3.5 pt-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-white/[0.08] text-white font-semibold'
                      : 'text-charcoal-400 hover:text-white hover:bg-white/[0.04]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-lavender' : 'text-charcoal-400'
                      }`}
                    />
                    <span className="truncate">{item.name}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Log Out */}
      <div className="p-3.5 border-t border-white/[0.06] space-y-2">
        {user?.email && (
          <div className="px-3 py-1.5">
            <p className="text-xs font-medium text-white truncate">
              {user.name || 'Account'}
            </p>
            <p className="text-[11px] text-charcoal-400 truncate">{user.email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-charcoal-400 hover:text-white hover:bg-white/[0.04] transition"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex w-60 bg-[#171820] border-r border-white/[0.06] flex-col shrink-0 select-none sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#171820] border-r border-white/[0.08] flex flex-col h-full select-none shadow-modal">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
