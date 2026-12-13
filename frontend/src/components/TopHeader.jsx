import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Settings as SettingsIcon,
  Menu,
} from 'lucide-react';
import UserAvatar from './UserAvatar';

export default function TopHeader({ onOpenMobileMenu = () => {} }) {
  const { user, notifications, websites, vulnerabilities, markNotificationRead, clearAllNotifications, logout } = useSecurity();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setShowSearchResults(true);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchResults(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredWebsites = searchQuery.trim()
    ? websites.filter((w) => w.domain.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  const filteredVulns = searchQuery.trim()
    ? vulnerabilities.filter(
        (v) =>
          v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (v.category || '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/dashboard') return 'Dashboard';
    if (path === '/websites') return 'My Websites';
    if (path.includes('/attack-surface')) return 'Attack Surface';
    if (path.includes('/verify')) return 'Website Verification';
    if (path === '/scans') return 'Security Scans';
    if (path.startsWith('/scans/')) return 'Scan Results';
    if (path.includes('/history')) return 'Scan History';
    if (path === '/reports') return 'Reports';
    if (path === '/settings') return 'Settings';
    if (path === '/support') return 'Support';
    return 'SecureStart';
  };

  return (
    <header className="h-16 bg-[#13141a]/95 backdrop-blur-md border-b border-white/[0.06] px-5 sm:px-7 lg:px-8 flex items-center justify-between sticky top-0 z-20 gap-4">
      {/* Left: Mobile drawer trigger + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden w-9 h-9 rounded-xl bg-[#1d1f27] border border-white/[0.08] flex items-center justify-center text-charcoal-200 hover:text-white transition shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold text-white truncate">{getPageTitle()}</span>
      </div>

      {/* Right: Clean Search + Bell + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <div className="relative" ref={searchRef}>
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search websites or findings..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setShowSearchResults(true);
              }}
              onFocus={() => setShowSearchResults(true)}
              className="w-40 sm:w-64 bg-[#1a1c24] border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/60 transition"
            />
          </div>

          {showSearchResults && searchQuery.trim() && (
            <div className="absolute right-0 mt-2 w-80 bg-[#1d1f27] border border-white/[0.08] rounded-2xl shadow-modal p-3 z-50 text-xs">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400 px-2 py-1">
                Websites ({filteredWebsites.length})
              </div>
              {filteredWebsites.length === 0 ? (
                <div className="text-charcoal-400 px-2 py-1 text-[11px]">No matching websites</div>
              ) : (
                filteredWebsites.map((site) => (
                  <button
                    key={site.website_id}
                    onClick={() => {
                      navigate('/websites');
                      setShowSearchResults(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/[0.04] flex items-center justify-between transition"
                  >
                    <span className="font-medium text-white truncate">{site.domain}</span>
                    <span className="text-[11px] text-charcoal-400 shrink-0">
                      {site.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </button>
                ))
              )}

              <div className="border-t border-white/[0.06] my-2" />

              <div className="text-[10px] font-semibold uppercase tracking-wider text-charcoal-400 px-2 py-1">
                Findings ({filteredVulns.length})
              </div>
              {filteredVulns.length === 0 ? (
                <div className="text-charcoal-400 px-2 py-1 text-[11px]">No matching findings</div>
              ) : (
                filteredVulns.slice(0, 4).map((vuln) => (
                  <button
                    key={vuln.vuln_id || vuln.finding_id}
                    onClick={() => {
                      if (vuln.scan_id) navigate(`/scans/${vuln.scan_id}`);
                      setShowSearchResults(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/[0.04] flex flex-col transition"
                  >
                    <span className="font-medium text-white truncate">{vuln.name}</span>
                    <span className="text-[10px] text-charcoal-400">{vuln.severity}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-9 h-9 rounded-xl bg-[#1a1c24] border border-white/[0.07] flex items-center justify-center text-charcoal-300 hover:text-white transition relative"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-peach" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-[#1d1f27] border border-white/[0.08] rounded-2xl shadow-modal p-3.5 z-50 animate-fade-in">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                <span className="font-semibold text-xs text-white">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    onClick={clearAllNotifications}
                    className="text-[11px] text-lavender hover:underline font-medium"
                  >
                    Mark read
                  </button>
                )}
              </div>

              <div className="py-2 space-y-1.5 max-h-64 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="text-center py-4 text-charcoal-400 text-xs">No alerts right now</div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        markNotificationRead(item.id);
                        if (item.link) navigate(item.link);
                        setShowNotifications(false);
                      }}
                      className={`p-2.5 rounded-xl text-xs cursor-pointer transition ${
                        item.read
                          ? 'text-charcoal-400 hover:bg-white/[0.03]'
                          : 'bg-white/[0.04] text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-semibold text-[11px] text-white">{item.title}</span>
                        <span className="text-[10px] text-charcoal-400">{item.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-charcoal-300 leading-tight">{item.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 p-1 pr-2 rounded-xl bg-[#1a1c24] border border-white/[0.07] hover:border-white/[0.14] transition"
          >
            <UserAvatar user={user} size="sm" />
            <span className="text-xs font-medium text-white hidden sm:inline max-w-[110px] truncate">
              {user?.name?.split(' ')[0] || 'Account'}
            </span>
            <ChevronDown className="w-3 h-3 text-charcoal-400 shrink-0" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-[#1d1f27] border border-white/[0.08] rounded-2xl shadow-modal p-2 z-50 text-xs">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <p className="font-semibold text-white text-xs truncate">{user?.name || 'Business Owner'}</p>
                <p className="text-[11px] text-charcoal-400 truncate">{user?.email || user?.company}</p>
              </div>

              <Link
                to="/settings"
                onClick={() => setShowProfileMenu(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-charcoal-300 hover:text-white hover:bg-white/[0.04] transition"
              >
                <SettingsIcon className="w-3.5 h-3.5" /> Settings
              </Link>

              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-cyber-red hover:bg-cyber-red/10 transition mt-1"
              >
                <LogOut className="w-3.5 h-3.5" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
