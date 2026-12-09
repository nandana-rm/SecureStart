import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Settings as SettingsIcon,
  ShieldCheck,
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
    ? vulnerabilities.filter((v) =>
        v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.category.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const getPageInfo = () => {
    const path = location.pathname;
    if (path === '/dashboard') return { title: 'Store Health Overview', sub: 'Website security & customer checkout protection' };
    if (path === '/websites') return { title: 'My Websites', sub: 'Manage your verified business web properties' };
    if (path.includes('/attack-surface')) return { title: 'Attack Surface Map', sub: 'Discovered pages, forms, endpoints & technology profile' };
    if (path.includes('/verify')) return { title: 'Website Verification', sub: 'Allowlist gatekeeper & target validation' };
    if (path === '/scans') return { title: 'Security Checkup', sub: 'Non-destructive automated website checkup' };
    if (path.startsWith('/scans/')) return { title: 'Store Security Report', sub: 'Action items & plain-English fix guides' };
    if (path.includes('/history')) return { title: 'Checkup History', sub: 'Track your website security score over time' };
    if (path === '/reports') return { title: 'Security Reports', sub: 'Downloadable executive summaries for developers & partners' };
    if (path === '/settings') return { title: 'Store Settings', sub: 'Organization profile and alert preferences' };
    if (path === '/support') return { title: 'Help & Guides', sub: 'Plain-English cybersecurity guides & specialist support' };
    return { title: 'SecureStart', sub: 'Small Business Security' };
  };

  const page = getPageInfo();
  const verifiedCount = websites.filter((w) => w.is_verified).length;

  return (
    <header className="h-16 bg-charcoal-900/95 backdrop-blur-md border-b border-white/[0.06] px-4 sm:px-6 lg:px-8 flex items-center justify-between sticky top-0 z-20 gap-4">
      {/* Mobile Menu Trigger + Current Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden w-9 h-9 rounded-xl bg-charcoal-800 border border-white/[0.08] flex items-center justify-center text-charcoal-200 hover:text-white hover:border-white/[0.18] transition shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-bold text-white tracking-tight leading-tight truncate">{page.title}</h1>
          <p className="text-[11px] text-charcoal-400 font-medium hidden sm:block truncate">{page.sub}</p>
        </div>
      </div>

      {/* Right Controls: Spacious Command Search + Gatekeeper Pill + Alerts + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        {/* Command Search Input */}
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
              className="w-40 sm:w-64 lg:w-80 bg-charcoal-850 border border-white/[0.08] rounded-xl pl-8 pr-11 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/70 focus:bg-charcoal-800 transition"
            />
            <span className="hidden sm:inline-block absolute right-2.5 text-[10px] font-mono text-charcoal-400 bg-charcoal-800 px-1.5 py-0.5 rounded border border-white/[0.07] pointer-events-none">
              ⌘K
            </span>
          </div>

          {showSearchResults && searchQuery.trim() && (
            <div className="absolute right-0 mt-2 w-80 bg-charcoal-800 border border-white/[0.08] rounded-2xl shadow-modal p-3 z-50 text-xs">
              <div className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 px-2 py-1">
                My Websites ({filteredWebsites.length})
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
                    <span className="font-semibold text-white truncate">{site.domain}</span>
                    <span className="text-[11px] text-lavender font-bold shrink-0">
                      {site.latest_score !== null ? `${site.latest_score}/100` : site.is_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </button>
                ))
              )}

              <div className="border-t border-white/[0.06] my-2"></div>

              <div className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 px-2 py-1">
                Security Fix Items ({filteredVulns.length})
              </div>
              {filteredVulns.length === 0 ? (
                <div className="text-charcoal-400 px-2 py-1 text-[11px]">No matching items</div>
              ) : (
                filteredVulns.slice(0, 3).map((vuln) => (
                  <button
                    key={vuln.vuln_id}
                    onClick={() => {
                      navigate(`/scans/${vuln.scan_id || 'scan-shopnova-latest'}`);
                      setShowSearchResults(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/[0.04] flex flex-col transition"
                  >
                    <span className="font-semibold text-white truncate">{vuln.name}</span>
                    <span className="text-[10px] text-charcoal-400">{vuln.category}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Subtle Allowlist Status Pill */}
        <Link
          to="/websites"
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-charcoal-850 border border-white/[0.07] hover:border-lavender/35 text-[11px] font-semibold text-charcoal-200 transition shrink-0"
          title="Verified websites ready for scanning"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-cyber-green" />
          <span>{verifiedCount}/{websites.length} Verified</span>
        </Link>

        {/* Notifications Icon Button */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="w-8 h-8 rounded-xl bg-charcoal-800 border border-white/[0.07] flex items-center justify-center text-charcoal-300 hover:text-white hover:border-white/[0.14] transition relative"
            title="Notifications"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-peach shadow-[0_0_6px_#FF9B70]"></span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-charcoal-800 border border-white/[0.08] rounded-2xl shadow-modal p-3.5 z-50 animate-fade-in">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-white">Store Alerts</span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-peach/15 text-peach border border-peach/25">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={clearAllNotifications}
                    className="text-[11px] text-lavender hover:underline font-semibold"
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
                      className={`p-2 rounded-xl text-xs cursor-pointer transition ${
                        item.read
                          ? 'bg-transparent text-charcoal-400 hover:bg-white/[0.03]'
                          : 'bg-white/[0.04] text-white border border-lavender/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="font-bold text-[11px] text-white flex items-center gap-1.5">
                          {item.type === 'critical' ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-cyber-red shadow-[0_0_6px_#F43F5E]"></span>
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-lavender shadow-[0_0_6px_#A5A8FF]"></span>
                          )}
                          {item.title}
                        </span>
                        <span className="text-[9px] text-charcoal-400">{item.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-charcoal-300 leading-tight">{item.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Avatar & Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 p-1 pr-2 rounded-xl bg-charcoal-800 border border-white/[0.07] hover:border-white/[0.14] transition"
          >
            <UserAvatar user={user} size="sm" />
            <span className="text-xs font-semibold text-white hidden sm:inline max-w-[110px] truncate">
              {user?.name?.split(' ')[0] || 'Owner'}
            </span>
            <ChevronDown className="w-3 h-3 text-charcoal-400 shrink-0" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-charcoal-800 border border-white/[0.08] rounded-2xl shadow-modal p-2 z-50 text-xs">
              <div className="px-3 py-2 border-b border-white/[0.06] mb-1">
                <p className="font-bold text-white text-xs truncate">{user?.name || 'Business Owner'}</p>
                <p className="text-[10px] text-charcoal-400 truncate">{user?.email || user?.company}</p>
                <span className="mt-1.5 inline-block text-[9px] font-bold text-lavender bg-lavender/10 px-2 py-0.5 rounded-full border border-lavender/20">
                  {user?.isGoogleAuth ? 'Google Authenticated' : 'Small Business Owner'}
                </span>
              </div>

              <Link
                to="/settings"
                onClick={() => setShowProfileMenu(false)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-charcoal-300 hover:text-white hover:bg-white/[0.04] transition"
              >
                <SettingsIcon className="w-3.5 h-3.5" /> Account Settings
              </Link>

              <button
                onClick={() => {
                  setShowProfileMenu(false);
                  logout();
                  navigate('/login');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-cyber-red hover:bg-cyber-red/10 transition mt-1"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
