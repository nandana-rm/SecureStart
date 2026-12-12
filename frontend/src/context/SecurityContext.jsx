import React, { createContext, useContext, useState, useEffect } from 'react';
import { validateWebsiteUrl } from '../utils/urlValidator';
import { websiteApi, module1Api, module2Api, reconApi, authApi, scanApi } from '../services/api';
import { supabase } from '../services/supabaseClient';

const SecurityContext = createContext(null);

export function SecurityProvider({ children }) {
  // 1. Active Logged-in User Session (starts unauthenticated until real backend/OAuth login)
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('securestart_token');
    const saved = localStorage.getItem('securestart_current_user');
    if (token && !token.startsWith('token-') && saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    // Clear stale simulated demo tokens
    if (token && token.startsWith('token-')) {
      localStorage.removeItem('securestart_token');
      localStorage.removeItem('securestart_current_user');
    }
    return null;
  });

  // 2. Live Workspace State (Populated exclusively from FastAPI/PostgreSQL)
  const [websites, setWebsites] = useState([]);
  const [scans, setScans] = useState([]);
  const [vulnerabilities, setVulnerabilities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [attackSurfaceMaps, setAttackSurfaceMaps] = useState({});

  const [activeWebsiteId, setActiveWebsiteId] = useState('ALL');
  const [toasts, setToasts] = useState([]);
  const [activeScanningSiteId, setActiveScanningSiteId] = useState(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  const hasBackendToken = () => {
    const token = localStorage.getItem('securestart_token');
    return Boolean(token && !token.startsWith('token-'));
  };

  // Synchronize active user profile to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('securestart_current_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('securestart_current_user');
      localStorage.removeItem('securestart_token');
    }
  }, [user]);

  const formatDuration = (startedAt, completedAt) => {
    if (!startedAt || !completedAt) return 'Pending';
    const ms = Math.max(0, new Date(completedAt).getTime() - new Date(startedAt).getTime());
    const totalSecs = Math.round(ms / 1000);
    if (totalSecs < 60) return `${Math.max(1, totalSecs)}s`;
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins}m ${secs}s`;
  };

  const mapBackendScan = (s, siteMap = {}) => {
    const site = siteMap[s.website_id];
    const score = s.security_score ?? null;
    const normStatus = String(s.status || 'Pending');
    const rating =
      score === null || score === undefined
        ? normStatus.toUpperCase() === 'FAILED'
          ? 'Scan Failed'
          : normStatus.toUpperCase() === 'COMPLETED'
          ? 'Sprint 2 Pending'
          : 'Evaluating...'
        : score >= 80
        ? 'Good'
        : score >= 50
        ? 'Needs Attention'
        : 'At Risk';

    const vulnsList = Array.isArray(s.vulnerabilities) ? s.vulnerabilities : [];
    const totalVulns = s.total_vulnerability_count ?? s.total_vulns ?? vulnsList.length;
    const discoveredUrls = Array.isArray(s.discovered_urls) ? s.discovered_urls : [];
    const discoveredCount = s.discovered_url_count ?? discoveredUrls.length;

    return {
      scan_id: s.scan_id,
      website_id: s.website_id,
      domain: s.domain || site?.domain || 'unknown',
      url: s.url || site?.url || '',
      status: normStatus,
      security_score: score,
      rating,
      error_message: s.error_message || null,
      started_at: s.started_at || s.created_at,
      completed_at: s.completed_at,
      duration: formatDuration(s.started_at || s.created_at, s.completed_at),
      discovered_urls: discoveredUrls,
      discovered_url_count: discoveredCount,
      pages_scanned: discoveredCount,
      severity_breakdown: s.severity_breakdown || {
        High: 0,
        Medium: 0,
        Low: 0,
        Informational: 0,
      },
      total_vulnerability_count: totalVulns,
      total_vulns: totalVulns,
    };
  };

  const syncBackendData = async () => {
    if (!hasBackendToken()) return false;
    setApiLoading(true);
    setApiError(null);
    try {
      const [backendSites, backendScans] = await Promise.all([
        websiteApi.list(),
        scanApi.list(),
      ]);

      const scansByWebsite = {};
      for (const sc of backendScans || []) {
        if (!scansByWebsite[sc.website_id]) {
          scansByWebsite[sc.website_id] = sc;
        }
      }

      const mappedSites = (backendSites || []).map((w) => {
        const latest = scansByWebsite[w.website_id];
        const score = w.latest_score ?? latest?.security_score ?? null;
        const sb = latest?.severity_breakdown || {};
        return {
          website_id: w.website_id,
          user_id: w.user_id,
          url: w.url,
          domain: w.domain,
          is_verified: Boolean(w.is_verified),
          verification_status: w.is_verified ? 'VERIFIED' : 'UNVERIFIED',
          verification_method: w.verification_method,
          verification_token: w.verification_token,
          latest_score: score,
          rating:
            score === null || score === undefined
              ? latest?.status?.toUpperCase() === 'COMPLETED'
                ? 'ZAP Scanned'
                : 'Not Scanned'
              : score >= 80
              ? 'Good'
              : score >= 50
              ? 'Needs Attention'
              : 'At Risk',
          last_scanned_at: w.last_scanned_at || latest?.completed_at || null,
          created_at: w.created_at,
          vuln_count: {
            critical: sb.Critical || 0,
            high: sb.High || 0,
            medium: sb.Medium || 0,
            low: sb.Low || 0,
            informational: sb.Informational || 0,
          },
        };
      });

      const siteMap = Object.fromEntries(mappedSites.map((s) => [s.website_id, s]));
      const mappedScans = (backendScans || []).map((s) => mapBackendScan(s, siteMap));

      // Hydrate vulnerabilities for the latest completed scan of each website (prevents multi-scan double-counting)
      const latestCompletedBySite = {};
      for (const sc of mappedScans) {
        if (String(sc.status).toUpperCase() === 'COMPLETED' && !latestCompletedBySite[sc.website_id]) {
          latestCompletedBySite[sc.website_id] = sc;
        }
      }
      const latestCompletedScans = Object.values(latestCompletedBySite);
      const detailResults = await Promise.all(
        latestCompletedScans.map((s) => scanApi.get(s.scan_id).catch(() => null))
      );

      const loadedVulns = [];
      for (const detail of detailResults) {
        if (detail && Array.isArray(detail.vulnerabilities)) {
          for (const v of detail.vulnerabilities) {
            loadedVulns.push({ ...v, website_id: detail.website_id });
          }
        }
      }

      setWebsites(mappedSites);
      setScans(mappedScans);
      setVulnerabilities(loadedVulns);
      setApiLoading(false);
      return true;
    } catch (err) {
      setApiLoading(false);
      setApiError(err?.message || 'Unable to reach SecureStart backend API.');
      return false;
    }
  };

  // Hydrate workspace from FastAPI on mount if authenticated
  useEffect(() => {
    if (hasBackendToken()) {
      syncBackendData();
    }
  }, []);

  // Listen to Supabase auth state changes (F-1.1 Google Sign-In)
  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        handleSupabaseUser(session.user, session.access_token);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        handleSupabaseUser(session.user, session.access_token);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSupabaseUser = (sbUser, accessToken) => {
    const email = sbUser.email || '';
    const fullName = sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || email.split('@')[0] || 'Google User';
    const avatar = sbUser.user_metadata?.avatar_url || fullName.substring(0, 2).toUpperCase();

    const mappedUser = {
      id: sbUser.id,
      name: fullName,
      email: email,
      company: sbUser.user_metadata?.company || `${fullName}'s Business`,
      role: 'Business Owner',
      avatar: avatar,
      isGoogleAuth: true,
      createdAt: sbUser.created_at || new Date().toISOString(),
    };

    if (accessToken) {
      localStorage.setItem('securestart_token', accessToken);
      module1Api
        .syncSupabaseSession()
        .then(() => syncBackendData())
        .catch(() => {
          setApiError('Signed in with Google, but SecureStart backend API is unreachable.');
        });
    }

    setUser(mappedUser);
  };

  // Toast helpers
  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // ==========================================
  // AUTHENTICATION: REGISTER & LOGIN (Backend JWT)
  // ==========================================

  const register = async ({ name, email, company, password }) => {
    if (!name || !email || !password) {
      return { success: false, error: 'Name, email, and password are required.' };
    }

    const cleanEmail = email.trim().toLowerCase();
    try {
      await authApi.register(name.trim(), cleanEmail, password);
      const loginData = await authApi.login(cleanEmail, password);
      const backendUser = {
        id: loginData.user.user_id,
        name: loginData.user.name,
        email: loginData.user.email,
        company: company?.trim() || `${loginData.user.name}'s Business`,
        role: loginData.user.role || 'user',
        avatar: loginData.user.name.split(' ').map((p) => p[0]).join('').substring(0, 2).toUpperCase() || 'BO',
        createdAt: loginData.user.created_at || new Date().toISOString(),
      };
      setUser(backendUser);
      setActiveWebsiteId('ALL');
      await syncBackendData();
      showToast(`Account created! Welcome to SecureStart, ${backendUser.name}.`, 'success');
      return { success: true, user: backendUser };
    } catch (apiErr) {
      return {
        success: false,
        error: apiErr?.message || 'Unable to register account. Verify the backend server is running.',
      };
    }
  };

  const login = async (email, password) => {
    if (!email || !password) {
      return { success: false, error: 'Please enter both email and password.' };
    }

    const cleanEmail = email.trim().toLowerCase();
    try {
      const loginData = await authApi.login(cleanEmail, password);
      const backendUser = {
        id: loginData.user.user_id,
        name: loginData.user.name,
        email: loginData.user.email,
        company: `${loginData.user.name}'s Business`,
        role: loginData.user.role || 'user',
        avatar: loginData.user.name.split(' ').map((p) => p[0]).join('').substring(0, 2).toUpperCase() || 'BO',
        createdAt: loginData.user.created_at || new Date().toISOString(),
      };
      setUser(backendUser);
      setActiveWebsiteId('ALL');
      await syncBackendData();
      showToast(`Welcome back, ${backendUser.name}!`, 'success');
      return { success: true, user: backendUser };
    } catch (apiErr) {
      return {
        success: false,
        error: apiErr?.message || 'Sign-in failed. Verify your credentials and ensure the backend server is running.',
      };
    }
  };

  const logout = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Supabase signOut error:', err);
      }
    }
    setUser(null);
    setWebsites([]);
    setScans([]);
    setVulnerabilities([]);
    setNotifications([]);
    setAttackSurfaceMaps({});
    localStorage.removeItem('securestart_current_user');
    localStorage.removeItem('securestart_token');
    showToast('Signed out of SecureStart', 'info');
  };

  // ==========================================
  // WEBSITE MANAGEMENT (Backend API)
  // ==========================================

  const addWebsite = async (url) => {
    if (!user) {
      showToast('You must be signed in to add a website.', 'error');
      return { success: false, error: 'Authentication required' };
    }

    const validation = validateWebsiteUrl(url);
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return { success: false, error: validation.error };
    }

    const { domain, url: cleanUrl } = validation;

    try {
      const backendSite = await websiteApi.create(cleanUrl);
      const newSite = {
        website_id: backendSite.website_id,
        user_id: backendSite.user_id,
        url: backendSite.url,
        domain: backendSite.domain || domain,
        is_verified: Boolean(backendSite.is_verified),
        verification_status: backendSite.is_verified ? 'VERIFIED' : 'UNVERIFIED',
        verification_method: backendSite.verification_method,
        verification_token: backendSite.verification_token,
        latest_score: null,
        rating: 'Not Scanned',
        last_scanned_at: null,
        created_at: backendSite.created_at || new Date().toISOString(),
        vuln_count: { critical: 0, high: 0, medium: 0, low: 0, informational: 0 },
      };

      setWebsites((prev) => [newSite, ...prev]);
      setActiveWebsiteId(newSite.website_id);
      showToast(`Added ${newSite.domain}! Complete verification to unlock ZAP scans.`, 'success');
      return { success: true, site: newSite };
    } catch (err) {
      const errMsg = err?.message || 'Failed to register website on backend.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const editWebsite = async (websiteId, newUrl) => {
    if (!user) {
      showToast('You must be signed in to edit a website.', 'error');
      return { success: false, error: 'Authentication required' };
    }

    const validation = validateWebsiteUrl(newUrl);
    if (!validation.valid) {
      showToast(validation.error, 'error');
      return { success: false, error: validation.error };
    }

    try {
      const updated = await websiteApi.update(websiteId, validation.url);
      setWebsites((prev) =>
        prev.map((w) =>
          w.website_id === websiteId
            ? {
                ...w,
                url: updated.url,
                domain: updated.domain,
                is_verified: Boolean(updated.is_verified),
                verification_status: updated.is_verified ? 'VERIFIED' : 'UNVERIFIED',
                verification_method: updated.verification_method,
                verification_token: updated.verification_token,
              }
            : w
        )
      );
      showToast(`Updated ${updated.domain}. Verification was reset—please re-verify before scanning.`, 'info');
      return { success: true };
    } catch (err) {
      const errMsg = err?.message || 'Failed to update website.';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const deleteWebsite = async (websiteId) => {
    const site = websites.find((w) => w.website_id === websiteId);
    try {
      await websiteApi.delete(websiteId);
      setWebsites((prev) => prev.filter((w) => w.website_id !== websiteId));
      setScans((prev) => prev.filter((s) => s.website_id !== websiteId));
      setVulnerabilities((prev) => prev.filter((v) => v.website_id !== websiteId));
      if (activeWebsiteId === websiteId) {
        setActiveWebsiteId('ALL');
      }
      showToast(`Deleted ${site ? site.domain : 'website'} and associated scan data.`, 'info');
    } catch (err) {
      showToast(err?.message || 'Failed to delete website.', 'error');
    }
  };

  // ==========================================
  // WEBSITE OWNERSHIP VERIFICATION (F-1.3 Allowlist)
  // ==========================================

  const verifyWebsite = async (websiteId, method = 'allowlist') => {
    const site = websites.find((w) => w.website_id === websiteId);
    if (!site) return { success: false, message: 'Website not found.' };

    try {
      const res = await websiteApi.verify(websiteId, method);
      setWebsites((prev) =>
        prev.map((s) =>
          s.website_id === websiteId
            ? {
                ...s,
                is_verified: Boolean(res.is_verified),
                verification_status: res.is_verified ? 'VERIFIED' : 'FAILED',
                verification_method: res.verification_method || method,
              }
            : s
        )
      );
      if (res.is_verified) {
        showToast(res.message || `Verified ${site.domain}! Scanning unlocked.`, 'success');
        return { success: true, status: 'VERIFIED', message: res.message };
      }
      showToast(res.message || `Verification failed for ${site.domain}.`, 'error');
      return { success: false, status: 'FAILED', message: res.message };
    } catch (err) {
      const errMsg = err?.message || 'Verification failed: backend API unavailable.';
      showToast(errMsg, 'error');
      return { success: false, status: 'FAILED', message: errMsg };
    }
  };

  // ==========================================
  // SECURITY SCANNING WORKFLOW (Real Backend OWASP ZAP API)
  // ==========================================

  const fetchScanDetail = async (scanId) => {
    if (!scanId || !hasBackendToken()) {
      return null;
    }
    const detail = await scanApi.get(scanId);
    const siteMap = Object.fromEntries(websites.map((w) => [w.website_id, w]));
    const mappedScan = mapBackendScan(detail, siteMap);
    const mappedVulns = (detail.vulnerabilities || []).map((v) => ({
      ...v,
      website_id: detail.website_id,
    }));

    setScans((prev) => {
      const exists = prev.some((s) => s.scan_id === mappedScan.scan_id);
      return exists
        ? prev.map((s) => (s.scan_id === mappedScan.scan_id ? mappedScan : s))
        : [mappedScan, ...prev];
    });

    // Update global dashboard vulnerabilities only when this scan is the latest completed scan for its website
    const latestCompletedForSite = scans.find(
      (s) => s.website_id === mappedScan.website_id && String(s.status).toUpperCase() === 'COMPLETED'
    );
    const isLatestForSite =
      !latestCompletedForSite || latestCompletedForSite.scan_id === mappedScan.scan_id;
    if (String(mappedScan.status).toUpperCase() === 'COMPLETED' && isLatestForSite) {
      setVulnerabilities((prev) => [
        ...mappedVulns,
        ...prev.filter((v) => v.website_id !== mappedScan.website_id),
      ]);
    }

    return { scan: mappedScan, vulnerabilities: mappedVulns };
  };

  const triggerScan = async (websiteId, onStatusChange) => {
    const site = websites.find((w) => w.website_id === websiteId);
    if (!site) {
      showToast('Website not found.', 'error');
      return { failed: true, error: 'Website not found.' };
    }

    if (!site.is_verified) {
      const msg = 'Only verified websites can be scanned. Please verify the website first.';
      showToast(msg, 'error');
      return { failed: true, error: msg };
    }

    if (activeScanningSiteId) {
      const msg = 'A security scan is already in progress. Please wait for it to complete.';
      showToast(msg, 'warning');
      return { failed: true, error: msg };
    }

    setActiveScanningSiteId(websiteId);

    try {
      if (onStatusChange) {
        onStatusChange({ status: 'Pending', phaseLabel: 'Submitting scan request to FastAPI backend...' });
      }

      const created = await scanApi.trigger(websiteId);
      const siteMap = { [site.website_id]: site };
      const initialRecord = mapBackendScan(created, siteMap);
      setScans((prev) => [initialRecord, ...prev]);

      let detail = null;
      const maxAttempts = 90; // Up to ~135s at 1.5s intervals (supports 2-min max spider duration)
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        await new Promise((r) => setTimeout(r, 1500));
        detail = await scanApi.get(created.scan_id);
        const normStatus = String(detail.status || '').toUpperCase();

        if (normStatus === 'PENDING' || normStatus === 'QUEUED') {
          if (onStatusChange) {
            onStatusChange({ status: 'Pending', phaseLabel: 'Scan queued. Connecting to OWASP ZAP daemon...' });
          }
        } else if (normStatus === 'RUNNING') {
          if (onStatusChange) {
            onStatusChange({
              status: 'Running',
              phaseLabel: 'ZAP spidering target URLs (max depth 2) & running passive analysis...',
            });
          }
        } else if (normStatus === 'COMPLETED' || normStatus === 'FAILED') {
          break;
        }
      }

      if (!detail || !['COMPLETED', 'FAILED'].includes(String(detail.status || '').toUpperCase())) {
        setActiveScanningSiteId(null);
        const timeoutMsg = `Scan status polling timed out for ${site.domain}.`;
        showToast(timeoutMsg, 'error');
        return { failed: true, error: timeoutMsg };
      }

      const finalScan = mapBackendScan(detail, siteMap);
      setScans((prev) => prev.map((s) => (s.scan_id === finalScan.scan_id ? finalScan : s)));

      if (String(detail.status).toUpperCase() === 'FAILED') {
        setActiveScanningSiteId(null);
        const errMsg = detail.error_message || `OWASP ZAP scan failed for ${site.domain}.`;
        if (onStatusChange) {
          onStatusChange({ status: 'Failed', phaseLabel: errMsg });
        }
        showToast(`Scan failed: ${errMsg}`, 'error');
        return { failed: true, error: errMsg, scan: finalScan };
      }

      if (onStatusChange) {
        onStatusChange({
          status: 'Completed',
          phaseLabel: `Completed! Discovered ${finalScan.discovered_url_count} URLs and ${finalScan.total_vulnerability_count} ZAP alerts.`,
        });
      }

      const realVulns = (detail.vulnerabilities || []).map((v) => ({
        ...v,
        website_id: detail.website_id,
      }));

      const sb = finalScan.severity_breakdown || {};
      setWebsites((prev) =>
        prev.map((w) =>
          w.website_id === websiteId
            ? {
                ...w,
                latest_score: finalScan.security_score,
                rating: finalScan.rating,
                last_scanned_at: finalScan.completed_at,
                vuln_count: {
                  critical: sb.Critical || 0,
                  high: sb.High || 0,
                  medium: sb.Medium || 0,
                  low: sb.Low || 0,
                  informational: sb.Informational || 0,
                },
              }
            : w
        )
      );

      setVulnerabilities((prev) => [
        ...realVulns,
        ...prev.filter((v) => v.website_id !== websiteId),
      ]);

      setActiveScanningSiteId(null);

      const newNotif = {
        id: `notif-${Date.now()}`,
        title: 'ZAP Scan Completed',
        message: `Scan for ${site.domain} discovered ${finalScan.discovered_url_count} URLs and ${finalScan.total_vulnerability_count} findings.`,
        type: 'info',
        timestamp: 'Just now',
        read: false,
        link: `/scans/${finalScan.scan_id}`,
      };
      setNotifications((prev) => [newNotif, ...prev]);
      showToast(
        `Scan completed for ${site.domain}: ${finalScan.discovered_url_count} URLs, ${finalScan.total_vulnerability_count} alerts.`,
        'success'
      );

      return finalScan;
    } catch (err) {
      setActiveScanningSiteId(null);
      const errMsg = err?.message || 'Unable to execute scan: backend API unavailable.';
      showToast(errMsg, 'error');
      return { failed: true, error: errMsg };
    }
  };

  const checkZapHealth = async () => {
    try {
      return await module2Api.zapHealth();
    } catch (err) {
      return {
        status: 'unavailable',
        available: false,
        version: null,
        error: err?.message || 'Backend API unreachable.',
      };
    }
  };

  // ==========================================
  // WEBSITE RECONNAISSANCE & ATTACK SURFACE MAPPING (F-1.4)
  // ==========================================

  const fetchAttackSurfaceMap = async (websiteId) => {
    if (!websiteId) return null;
    try {
      const mapData = await reconApi.getMap(websiteId);
      setAttackSurfaceMaps((prev) => ({ ...prev, [websiteId]: mapData }));
      return mapData;
    } catch {
      return attackSurfaceMaps[websiteId] || null;
    }
  };

  const runReconnaissance = async (websiteId, options = { max_depth: 2, max_pages: 25, use_playwright: true }) => {
    const site = websites.find((w) => w.website_id === websiteId);
    if (!site) {
      showToast('Website not found.', 'error');
      return { success: false, error: 'Website not found.' };
    }
    if (!site.is_verified) {
      const msg = 'Website must be verified against the allowlist before mapping its attack surface.';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }

    try {
      const mapData = await reconApi.run(websiteId, options);
      setAttackSurfaceMaps((prev) => ({ ...prev, [websiteId]: mapData }));
      showToast(
        `Mapped ${mapData.summary?.pages_count || 0} pages, ${mapData.summary?.forms_count || 0} forms, and ${mapData.summary?.endpoints_count || 0} endpoints on ${site.domain}!`,
        'success'
      );
      return { success: true, data: mapData };
    } catch (err) {
      const msg = err.message || 'Reconnaissance failed. Ensure the backend and target website are running.';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }
  };

  // Notifications helpers
  const markNotificationRead = (id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const clearAllNotifications = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read', 'info');
  };

  return (
    <SecurityContext.Provider
      value={{
        user,
        websites,
        scans,
        vulnerabilities,
        notifications,
        attackSurfaceMaps,
        toasts,
        activeWebsiteId,
        activeScanningSiteId,
        apiLoading,
        apiError,
        setActiveWebsiteId,
        showToast,
        removeToast,
        register,
        login,
        logout,
        addWebsite,
        editWebsite,
        deleteWebsite,
        verifyWebsite,
        fetchAttackSurfaceMap,
        runReconnaissance,
        triggerScan,
        fetchScanDetail,
        syncBackendData,
        checkZapHealth,
        markNotificationRead,
        clearAllNotifications,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
}

export const useSecurity = () => {
  const context = useContext(SecurityContext);
  if (!context) {
    throw new Error('useSecurity must be used within a SecurityProvider');
  }
  return context;
};
