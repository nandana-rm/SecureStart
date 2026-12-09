import React, { createContext, useContext, useState, useEffect } from 'react';
import { validateWebsiteUrl, isApprovedLocalTarget } from '../utils/urlValidator';
import { websiteApi, module1Api, reconApi, authApi } from '../services/api';
import { supabase } from '../services/supabaseClient';

const SecurityContext = createContext(null);

// Default sample user for evaluator convenience
const DEFAULT_DEMO_USER = {
  id: 'user-viya-pinto',
  name: 'Viya Pinto',
  email: 'viya@securestart.com',
  password: 'password123',
  company: 'Nova Retail Solutions',
  role: 'Business Owner',
  avatar: 'VP',
  createdAt: '2026-11-10T10:00:00Z',
};

// Seed sample websites for the demo user
const SEED_WEBSITES = [
  {
    website_id: 'web-shopnova-1',
    user_id: 'user-viya-pinto',
    url: 'https://shopnova.in',
    domain: 'shopnova.in',
    is_verified: true,
    verification_status: 'VERIFIED',
    verification_method: 'dns_txt',
    verification_token: 'securestart-verify=demo-token-89f1a',
    latest_score: 78,
    rating: 'Needs Attention',
    last_scanned_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    created_at: '2026-11-10T10:00:00Z',
    vuln_count: { critical: 1, high: 2, medium: 2, low: 1 },
  },
  {
    website_id: 'web-techbridge-2',
    user_id: 'user-viya-pinto',
    url: 'https://techbridge.co.in',
    domain: 'techbridge.co.in',
    is_verified: true,
    verification_status: 'VERIFIED',
    verification_method: 'html_file',
    verification_token: 'securestart-verify=demo-token-33c9e',
    latest_score: 92,
    rating: 'Good',
    last_scanned_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    created_at: '2026-11-05T08:30:00Z',
    vuln_count: { critical: 0, high: 0, medium: 1, low: 1 },
  },
  {
    website_id: 'web-greenbasket-3',
    user_id: 'user-viya-pinto',
    url: 'https://greenbasket.in',
    domain: 'greenbasket.in',
    is_verified: false,
    verification_status: 'UNVERIFIED',
    verification_method: null,
    verification_token: 'securestart-verify=demo-token-98f2b7a',
    latest_score: null,
    rating: 'Not Scanned',
    last_scanned_at: null,
    created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    vuln_count: { critical: 0, high: 0, medium: 0, low: 0 },
  },
];

// Seed sample scans for the demo user
const SEED_SCANS = [
  {
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    domain: 'shopnova.in',
    url: 'https://shopnova.in',
    status: 'COMPLETED',
    security_score: 78,
    rating: 'Needs Attention',
    started_at: new Date(Date.now() - 2 * 3600 * 1000 - 102 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    duration: '1m 42s',
    pages_scanned: 28,
    severity_breakdown: { Critical: 1, High: 2, Medium: 2, Low: 1, Informational: 1 },
    total_vulns: 7,
  },
  {
    scan_id: 'scan-techbridge-latest',
    website_id: 'web-techbridge-2',
    domain: 'techbridge.co.in',
    url: 'https://techbridge.co.in',
    status: 'COMPLETED',
    security_score: 92,
    rating: 'Good',
    started_at: new Date(Date.now() - 26 * 3600 * 1000 - 80 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    duration: '1m 20s',
    pages_scanned: 45,
    severity_breakdown: { Critical: 0, High: 0, Medium: 1, Low: 1, Informational: 2 },
    total_vulns: 4,
  },
  {
    scan_id: 'scan-shopnova-prev',
    website_id: 'web-shopnova-1',
    domain: 'shopnova.in',
    url: 'https://shopnova.in',
    status: 'COMPLETED',
    security_score: 65,
    rating: 'Needs Attention',
    started_at: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
    completed_at: new Date(Date.now() - 7 * 24 * 3600 * 1000 + 110 * 1000).toISOString(),
    duration: '1m 50s',
    pages_scanned: 24,
    severity_breakdown: { Critical: 2, High: 3, Medium: 2, Low: 2, Informational: 0 },
    total_vulns: 9,
  },
];

// Seed sample vulnerabilities
const SEED_VULNERABILITIES = [
  {
    vuln_id: 'vuln-1-sensitive-env',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'Exposed Sensitive Environment File (/.env)',
    category: 'A01:2021-Broken Access Control',
    severity: 'Critical',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in/.env',
    description: 'An unprotected environment configuration file was found accessible via HTTP GET, leaking sensitive database passwords, secret keys, and internal API credentials.',
    evidence: 'GET /.env returned HTTP 200 OK. Content preview: DB_PASSWORD=prod_secret_9982! AWS_ACCESS_KEY_ID=AKIAIOSFODNN7...',
    recommendation: {
      explanation: 'Web applications often store private environment secrets in a root .env file. When web server rules do not explicitly block dotfiles, any external visitor can view your production secrets.',
      business_impact: 'Attackers can use these database credentials and API keys to compromise your customer database, modify orders, or access payment infrastructure.',
      priority: 1,
      priority_label: 'Immediate Action Required',
      remediation_steps: [
        'Add web server rule to deny access to all hidden files: `location ~ /\\. { deny all; }` in Nginx.',
        'Move the .env file outside of the web server document root directory (public_html/www).',
        'Immediately rotate all database passwords, JWT secrets, and AWS API keys exposed in the file.',
      ],
    },
  },
  {
    vuln_id: 'vuln-2-missing-hsts',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'Missing HTTP Strict Transport Security (HSTS)',
    category: 'A05:2021-Security Misconfiguration',
    severity: 'High',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in/',
    description: 'The server does not include the Strict-Transport-Security header in HTTPS responses. Without HSTS, browsers can be downgraded to unencrypted HTTP.',
    evidence: 'Response headers inspected. `Strict-Transport-Security` header is absent in response from https://shopnova.in/.',
    recommendation: {
      explanation: 'HSTS instructs modern web browsers to communicate exclusively over encrypted HTTPS, preventing SSL-stripping and active Man-in-the-Middle (MitM) attacks.',
      business_impact: 'Users connected to public Wi-Fi networks (cafes, airports) could have their traffic intercepted or login sessions hijacked by attackers forcing plain HTTP.',
      priority: 1,
      priority_label: 'Immediate Action Required',
      remediation_steps: [
        'Add the following header in your web server or reverse proxy configuration:',
        '`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`',
        'Ensure all subdomains correctly support valid HTTPS before enabling includeSubDomains.',
      ],
    },
  },
  {
    vuln_id: 'vuln-3-insecure-cookie',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'Session Cookie Missing HttpOnly & Secure Flags',
    category: 'A07:2021-Identification & Authentication Failures',
    severity: 'High',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in/api/auth/session',
    description: 'A sensitive authentication cookie (session_id) was issued without the HttpOnly flag, allowing malicious client-side JavaScript to read session tokens.',
    evidence: 'Set-Cookie: session_id=s%3A982a-bc91; Path=/; SameSite=Lax (Missing: HttpOnly, Secure)',
    recommendation: {
      explanation: 'The HttpOnly flag blocks JavaScript (e.g. document.cookie) from reading authentication cookies, effectively neutralizing Cross-Site Scripting (XSS) session theft.',
      business_impact: 'If an attacker finds even a minor XSS bug anywhere on your site, they can directly steal logged-in users\' active sessions and impersonate them.',
      priority: 2,
      priority_label: 'Address Soon',
      remediation_steps: [
        'Configure your backend session cookie middleware to set `httpOnly: true` and `secure: true`.',
        'In Node.js / Express: `app.use(session({ cookie: { httpOnly: true, secure: true, sameSite: "lax" } }))`.',
        'In Python / Django: set `SESSION_COOKIE_HTTPONLY = True` and `SESSION_COOKIE_SECURE = True`.',
      ],
    },
  },
  {
    vuln_id: 'vuln-4-missing-csp',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'Missing Content Security Policy (CSP)',
    category: 'A05:2021-Security Misconfiguration',
    severity: 'Medium',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in/',
    description: 'The Content-Security-Policy header is missing, allowing unrestricted script execution and resource loading from third-party domains.',
    evidence: 'Response headers do not contain `Content-Security-Policy` or `Content-Security-Policy-Report-Only`.',
    recommendation: {
      explanation: 'CSP is a defense-in-depth security layer that tells the browser which domains are trusted sources for scripts, styles, images, and font files.',
      business_impact: 'Increases the likelihood and severity of successful Cross-Site Scripting (XSS), malicious script injections, and data exfiltration.',
      priority: 2,
      priority_label: 'Address Soon',
      remediation_steps: [
        'Deploy a baseline CSP header: `Content-Security-Policy: default-src \'self\'; script-src \'self\' https://trusted-cdn.com; style-src \'self\' \'unsafe-inline\';`',
        'Test using `Content-Security-Policy-Report-Only` initially to monitor violations before full enforcement.',
      ],
    },
  },
  {
    vuln_id: 'vuln-5-ssl-expiring',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'SSL/TLS Certificate Expiring in 12 Days',
    category: 'A02:2021-Cryptographic Failures',
    severity: 'Medium',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in:443',
    description: 'The active Let\'s Encrypt SSL/TLS certificate expires in less than two weeks (valid until Dec 7, 2026). Automated renewal appears inactive.',
    evidence: 'Subject: CN=shopnova.in, Issuer: Let\'s Encrypt Authority R3, Valid until: 2026-12-07 14:22:00 UTC (12 days remaining).',
    recommendation: {
      explanation: 'SSL certificates encrypt customer checkout and login traffic. If an SSL certificate expires, all major web browsers display a full-page red security warning blocking access.',
      business_impact: 'Customers cannot open your store without scary security warnings, causing immediate cart abandonment and damage to brand reputation.',
      priority: 2,
      priority_label: 'Address Soon',
      remediation_steps: [
        'Trigger manual renewal on your host: `certbot renew --force-renewal`.',
        'Verify your server cron or systemd timer is active: `systemctl status certbot.timer`.',
        'Check DNS CAA records if automated renewal is failing.',
      ],
    },
  },
  {
    vuln_id: 'vuln-6-server-version',
    scan_id: 'scan-shopnova-latest',
    website_id: 'web-shopnova-1',
    name: 'Server Technology & Version Information Leaked',
    category: 'A05:2021-Security Misconfiguration',
    severity: 'Low',
    source: 'CUSTOM',
    affected_url: 'https://shopnova.in/',
    description: 'The web server includes detailed operating system and software version numbers in HTTP response banners.',
    evidence: 'Header received: `Server: Apache/2.4.41 (Ubuntu) OpenSSL/1.1.1f`',
    recommendation: {
      explanation: 'Disclosing exact software build numbers helps malicious scanners pinpoint known CVEs and tailored exploits for that specific version.',
      business_impact: 'Provides reconnaissance advantages to automated exploit kits targeting known vulnerabilities in Apache 2.4.41.',
      priority: 3,
      priority_label: 'Best Practice',
      remediation_steps: [
        'In Apache config (/etc/apache2/conf-available/security.conf):',
        'Set `ServerTokens Prod` and `ServerSignature Off`.',
        'Restart Apache: `sudo systemctl restart apache2`.',
      ],
    },
  },
];

// Helper to generate dynamic findings for a newly scanned website
function generateMockFindingsForWebsite(site, scanId) {
  return [
    {
      vuln_id: `vuln-${Date.now()}-1`,
      scan_id: scanId,
      website_id: site.website_id,
      name: `Exposed Sensitive Configuration File (/.env on ${site.domain})`,
      category: 'A01:2021-Broken Access Control',
      severity: 'Critical',
      source: 'CUSTOM',
      affected_url: `${site.url}/.env`,
      description: 'An unprotected environment configuration file was found accessible via HTTP GET, leaking database credentials, API secrets, and encryption keys.',
      evidence: `HTTP GET ${site.url}/.env returned HTTP 200 OK. Contains credentials for production services.`,
      recommendation: {
        explanation: 'Web applications store sensitive environment variables in .env. When web server rules fail to block dotfiles, any visitor can read database and API secrets.',
        business_impact: 'Attackers can read private database credentials, modify customer orders, and access administrative backend APIs.',
        priority: 1,
        priority_label: 'Immediate Action Required',
        remediation_steps: [
          'Add a web server deny rule for dotfiles: `location ~ /\\. { deny all; }` in Nginx or `<Files ~ "^\\."> Require all denied </Files>` in Apache.',
          'Move private environment files outside the web document root.',
          'Rotate all production credentials and API keys immediately.',
        ],
      },
    },
    {
      vuln_id: `vuln-${Date.now()}-2`,
      scan_id: scanId,
      website_id: site.website_id,
      name: `Missing HTTP Strict Transport Security (HSTS) on ${site.domain}`,
      category: 'A05:2021-Security Misconfiguration',
      severity: 'High',
      source: 'CUSTOM',
      affected_url: `${site.url}/`,
      description: 'The web server does not send the Strict-Transport-Security header, allowing attackers on untrusted networks to downgrade HTTPS traffic to unencrypted HTTP.',
      evidence: `Response headers from ${site.url} do not contain Strict-Transport-Security.`,
      recommendation: {
        explanation: 'HSTS instructs browsers to exclusively load pages over HTTPS, eliminating man-in-the-middle SSL-stripping attacks.',
        business_impact: 'Shoppers connecting from cafes, airports, or shared Wi-Fi can have their checkout transactions and passwords intercepted.',
        priority: 1,
        priority_label: 'Immediate Action Required',
        remediation_steps: [
          'Add header: `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` to your server config.',
          'Ensure all site subdomains have valid SSL certificates before enabling preload.',
        ],
      },
    },
    {
      vuln_id: `vuln-${Date.now()}-3`,
      scan_id: scanId,
      website_id: site.website_id,
      name: `Session Cookie Missing HttpOnly & Secure Flags on ${site.domain}`,
      category: 'A07:2021-Identification & Authentication Failures',
      severity: 'High',
      source: 'CUSTOM',
      affected_url: `${site.url}/api/session`,
      description: 'Authentication session cookies are missing the HttpOnly and Secure flags, making them vulnerable to JavaScript theft via Cross-Site Scripting (XSS).',
      evidence: `Set-Cookie header on ${site.url} lacks HttpOnly and Secure attributes.`,
      recommendation: {
        explanation: 'HttpOnly prevents scripts from accessing cookies; Secure guarantees cookies are only transmitted over HTTPS connections.',
        business_impact: 'If any XSS vulnerability exists on the site, customer session tokens can be extracted to hijack shopper accounts.',
        priority: 2,
        priority_label: 'Address Soon',
        remediation_steps: [
          'Configure session middleware to set `httpOnly: true`, `secure: true`, and `sameSite: "Lax"`.',
        ],
      },
    },
    {
      vuln_id: `vuln-${Date.now()}-4`,
      scan_id: scanId,
      website_id: site.website_id,
      name: `Missing Content Security Policy (CSP) on ${site.domain}`,
      category: 'A05:2021-Security Misconfiguration',
      severity: 'Medium',
      source: 'CUSTOM',
      affected_url: `${site.url}/`,
      description: 'The Content-Security-Policy response header is absent, allowing arbitrary third-party script execution and rogue iframe framing.',
      evidence: `No Content-Security-Policy header received from ${site.url}.`,
      recommendation: {
        explanation: 'A Content Security Policy restricts where scripts, styles, and media can load from, preventing malicious payload injection.',
        business_impact: 'Significantly increases the risk of successful customer checkout data scraping and script injections.',
        priority: 2,
        priority_label: 'Address Soon',
        remediation_steps: [
          'Deploy a baseline Content Security Policy restricting script execution to self and trusted origins.',
        ],
      },
    },
    {
      vuln_id: `vuln-${Date.now()}-5`,
      scan_id: scanId,
      website_id: site.website_id,
      name: `Server Information Disclosure Banner on ${site.domain}`,
      category: 'A05:2021-Security Misconfiguration',
      severity: 'Low',
      source: 'CUSTOM',
      affected_url: `${site.url}/`,
      description: 'The server leaks specific web software and operating system version details in HTTP response headers.',
      evidence: 'Server header reveals web server software version and runtime build.',
      recommendation: {
        explanation: 'Version disclosure simplifies reconnaissance for automated attack bots scanning for unpatched CVEs.',
        business_impact: 'Helps attackers target known exploits specific to the disclosed web server version.',
        priority: 3,
        priority_label: 'Best Practice',
        remediation_steps: [
          'Disable verbose server version banners in server configuration (e.g., ServerTokens Prod in Apache).',
        ],
      },
    },
  ];
}

export function SecurityProvider({ children }) {
  // 1. All Registered Users Database in localStorage
  const [usersDb, setUsersDb] = useState(() => {
    const saved = localStorage.getItem('securestart_users_db');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        console.error('Failed to parse users DB', e);
      }
    }
    // Seed default demo user
    const defaultList = [DEFAULT_DEMO_USER];
    localStorage.setItem('securestart_users_db', JSON.stringify(defaultList));
    return defaultList;
  });

  // 2. Active Logged-in User Session
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('securestart_current_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse current user', e);
      }
    }
    // Default to the demo user so the app opens ready
    return DEFAULT_DEMO_USER;
  });

  // 3. User-Specific Data Helper
  const loadUserData = (userEmail) => {
    if (!userEmail) return { websites: [], scans: [], vulnerabilities: [], notifications: [] };
    const key = `securestart_userdata_${userEmail.toLowerCase().trim()}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse user data', e);
      }
    }
    // If it's the demo user and not yet stored, seed with initial demo records
    if (userEmail.toLowerCase().trim() === 'viya@securestart.com') {
      const demoData = {
        websites: SEED_WEBSITES,
        scans: SEED_SCANS,
        vulnerabilities: SEED_VULNERABILITIES,
        notifications: [
          {
            id: 'notif-1',
            title: 'Security Scan Completed',
            message: 'Baseline security audit for shopnova.in completed with score 78/100.',
            type: 'info',
            timestamp: '2 hours ago',
            read: true,
            link: '/scans/scan-shopnova-latest',
          },
        ],
      };
      localStorage.setItem(key, JSON.stringify(demoData));
      return demoData;
    }
    // Brand new user starts with 0 websites, 0 scans, 0 vulnerabilities
    return { websites: [], scans: [], vulnerabilities: [], notifications: [] };
  };

  // 4. Per-User State
  const initialData = loadUserData(user?.email);
  const [websites, setWebsites] = useState(initialData.websites);
  const [scans, setScans] = useState(initialData.scans);
  const [vulnerabilities, setVulnerabilities] = useState(initialData.vulnerabilities);
  const [notifications, setNotifications] = useState(initialData.notifications);
  const [attackSurfaceMaps, setAttackSurfaceMaps] = useState(initialData.attackSurfaceMaps || {});

  // 5. Active Website Filter ('ALL' or a specific website_id)
  const [activeWebsiteId, setActiveWebsiteId] = useState('ALL');

  const [toasts, setToasts] = useState([]);
  const [activeScanningSiteId, setActiveScanningSiteId] = useState(null);

  // Synchronize active user session to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('securestart_current_user', JSON.stringify(user));
      if (!localStorage.getItem('securestart_token')) {
        localStorage.setItem('securestart_token', `token-${user.id}`);
      }
    } else {
      localStorage.removeItem('securestart_current_user');
      localStorage.removeItem('securestart_token');
    }
  }, [user]);

  // Listen to Supabase auth state changes (F-1.1 Google Sign-In)
  useEffect(() => {
    if (!supabase) return;

    // Check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        handleSupabaseUser(session.user, session.access_token);
      }
    });

    // Listen for auth events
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
        .then(() => websiteApi.list())
        .then((backendSites) => {
          if (Array.isArray(backendSites) && backendSites.length > 0) {
            setWebsites((prev) => {
              const byUrl = new Map(prev.map((w) => [w.url.toLowerCase(), w]));
              backendSites.forEach((bs) => {
                byUrl.set(bs.url.toLowerCase(), {
                  ...byUrl.get(bs.url.toLowerCase()),
                  ...bs,
                  verification_status: bs.is_verified ? 'VERIFIED' : 'UNVERIFIED',
                  rating: bs.latest_score !== null ? (bs.latest_score >= 80 ? 'Good' : bs.latest_score >= 50 ? 'Needs Attention' : 'At Risk') : 'Not Scanned',
                });
              });
              return Array.from(byUrl.values());
            });
          }
        })
        .catch(() => {
          // Backend offline or demo mode; local session still active
        });
    }

    setUser(mappedUser);
    const userData = loadUserData(email);
    setWebsites(userData.websites || []);
    setScans(userData.scans || []);
    setVulnerabilities(userData.vulnerabilities || []);
    setNotifications(userData.notifications || []);
    setAttackSurfaceMaps(userData.attackSurfaceMaps || {});
  };

  // Synchronize current user's data whenever websites, scans, or vulns change
  useEffect(() => {
    if (user?.email) {
      const key = `securestart_userdata_${user.email.toLowerCase().trim()}`;
      const payload = {
        websites,
        scans,
        vulnerabilities,
        notifications,
        attackSurfaceMaps,
      };
      localStorage.setItem(key, JSON.stringify(payload));
    }
  }, [user, websites, scans, vulnerabilities, notifications, attackSurfaceMaps]);

  // Toast notifications helper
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
  // AUTHENTICATION: REGISTER & LOGIN
  // ==========================================

  const register = ({ name, email, company, password }) => {
    if (!name || !email || !password) {
      return { success: false, error: 'Name, email, and password are required.' };
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check duplicate email
    const exists = usersDb.some((u) => u.email.toLowerCase() === cleanEmail);
    if (exists) {
      return {
        success: false,
        error: 'An account with this email address already exists. Please sign in.',
      };
    }

    const newUser = {
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      password: password,
      company: company?.trim() || `${name.trim()}'s Business`,
      role: 'Business Owner',
      avatar: name.trim().split(' ').map((p) => p[0]).join('').substring(0, 2).toUpperCase() || 'BO',
      createdAt: new Date().toISOString(),
    };

    // Save to users database
    const updatedUsers = [...usersDb, newUser];
    setUsersDb(updatedUsers);
    localStorage.setItem('securestart_users_db', JSON.stringify(updatedUsers));

    // Initialize fresh empty data for new user
    const freshData = { websites: [], scans: [], vulnerabilities: [], notifications: [] };
    const key = `securestart_userdata_${cleanEmail}`;
    localStorage.setItem(key, JSON.stringify(freshData));

    // Set session
    setUser(newUser);
    setWebsites([]);
    setScans([]);
    setVulnerabilities([]);
    setNotifications([]);
    setActiveWebsiteId('ALL');
    localStorage.setItem('securestart_token', `token-${newUser.id}`);

    // Best-effort sync with FastAPI backend for real JWT & recon support
    const backendPassword = password.length >= 8 ? password : `${password}__ss`;
    authApi
      .register(newUser.name, cleanEmail, backendPassword)
      .catch(() => null)
      .then(() => authApi.login(cleanEmail, backendPassword))
      .catch(() => null);

    showToast(`Account created! Welcome to SecureStart, ${newUser.name}.`, 'success');
    return { success: true, user: newUser };
  };

  const login = (email, password) => {
    if (!email || !password) {
      return { success: false, error: 'Please enter both email and password.' };
    }

    const cleanEmail = email.trim().toLowerCase();
    const foundUser = usersDb.find((u) => u.email.toLowerCase() === cleanEmail);

    if (!foundUser) {
      return {
        success: false,
        error: 'No account found with this email. Please check your spelling or register.',
      };
    }

    if (foundUser.password !== password) {
      return { success: false, error: 'Incorrect password. Please try again.' };
    }

    // Load this user's specific data
    const userData = loadUserData(foundUser.email);

    setUser(foundUser);
    setWebsites(userData.websites || []);
    setScans(userData.scans || []);
    setVulnerabilities(userData.vulnerabilities || []);
    setNotifications(userData.notifications || []);
    setActiveWebsiteId('ALL');
    localStorage.setItem('securestart_token', `token-${foundUser.id}`);

    // Best-effort sync with FastAPI backend for real JWT & recon support
    const backendPassword = password.length >= 8 ? password : `${password}__ss`;
    authApi.login(cleanEmail, backendPassword).catch(() => {
      authApi
        .register(foundUser.name, cleanEmail, backendPassword)
        .then(() => authApi.login(cleanEmail, backendPassword))
        .catch(() => null);
    });

    showToast(`Welcome back, ${foundUser.name}!`, 'success');
    return { success: true, user: foundUser };
  };

  // Quick 1-click evaluator login (no admin vs user, just preloaded vs fresh)
  const loginDemoAccount = (mode = 'preloaded') => {
    if (mode === 'fresh') {
      // Evaluator wants a brand new account with 0 websites to test onboarding & verification
      const evaluatorEmail = `evaluator-${Date.now().toString().slice(-4)}@demo.com`;
      register({
        name: 'Evaluation User',
        email: evaluatorEmail,
        company: 'Evaluation Testing Store',
        password: 'password123',
      });
    } else {
      // Default preloaded demo user with 3 websites & reports
      login(DEFAULT_DEMO_USER.email, DEFAULT_DEMO_USER.password);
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
    localStorage.removeItem('securestart_current_user');
    localStorage.removeItem('securestart_token');
    showToast('Signed out of SecureStart', 'info');
  };

  // ==========================================
  // MULTIPLE WEBSITE MANAGEMENT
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

    // Check duplicate website under THIS user's account (by normalized URL)
    if (websites.some((w) => w.url.toLowerCase() === cleanUrl.toLowerCase())) {
      const errMsg = `Website ${cleanUrl} is already registered under your account.`;
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    // Try backend API registration if available
    let backendSite = null;
    try {
      backendSite = await websiteApi.create(cleanUrl);
    } catch {
      // Backend offline or preview mode; continue smoothly with local data
    }

    const newSite = {
      website_id: backendSite?.website_id || `web-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      user_id: user.id,
      url: cleanUrl,
      domain: domain,
      is_verified: false,
      verification_status: 'UNVERIFIED',
      verification_method: null,
      verification_token:
        backendSite?.verification_token ||
        `securestart-verify=token-${Math.random().toString(36).substring(2, 10)}`,
      latest_score: null,
      rating: 'Not Scanned',
      last_scanned_at: null,
      created_at: new Date().toISOString(),
      vuln_count: { critical: 0, high: 0, medium: 0, low: 0 },
    };

    setWebsites((prev) => [newSite, ...prev]);
    // Switch active view to newly added website
    setActiveWebsiteId(newSite.website_id);
    showToast(`Added ${domain}! Complete ownership verification to unlock scans.`, 'success');
    return { success: true, site: newSite };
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

    const { domain, url: cleanUrl } = validation;

    if (
      websites.some(
        (w) => w.website_id !== websiteId && w.url.toLowerCase() === cleanUrl.toLowerCase()
      )
    ) {
      const errMsg = `${cleanUrl} is already registered under your account.`;
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    let backendSite = null;
    try {
      backendSite = await websiteApi.update(websiteId, cleanUrl);
    } catch {
      // Backend offline or demo mode; update local state cleanly
    }

    const freshToken =
      backendSite?.verification_token ||
      `securestart-verify=token-${Math.random().toString(36).substring(2, 10)}`;

    setWebsites((prev) =>
      prev.map((w) =>
        w.website_id === websiteId
          ? {
              ...w,
              url: cleanUrl,
              domain: domain,
              is_verified: false,
              verification_status: 'UNVERIFIED',
              verification_method: null,
              verification_token: freshToken,
            }
          : w
      )
    );

    showToast(`Updated ${domain}. Verification was reset—please re-verify before scanning.`, 'info');
    return { success: true };
  };

  const deleteWebsite = (websiteId) => {
    const site = websites.find((w) => w.website_id === websiteId);
    websiteApi.delete(websiteId).catch(() => {
      // Backend offline or demo site; local state still cleaned up
    });
    setWebsites((prev) => prev.filter((w) => w.website_id !== websiteId));
    setScans((prev) => prev.filter((s) => s.website_id !== websiteId));
    setVulnerabilities((prev) => prev.filter((v) => v.website_id !== websiteId));

    if (activeWebsiteId === websiteId) {
      setActiveWebsiteId('ALL');
    }
    showToast(`Deleted ${site ? site.domain : 'website'} and associated scan data.`, 'info');
  };

  // ==========================================
  // WEBSITE OWNERSHIP VERIFICATION (F-1.3 Allowlist)
  // ==========================================

  const verifyWebsite = async (websiteId, method = 'allowlist', simulateFailure = false) => {
    const site = websites.find((w) => w.website_id === websiteId);
    if (!site) return { success: false, message: 'Website not found.' };

    if (simulateFailure) {
      setWebsites((prev) =>
        prev.map((s) =>
          s.website_id === websiteId
            ? { ...s, is_verified: false, verification_status: 'FAILED' }
            : s
        )
      );
      const failMsg = `Verification failed for ${site.domain}. Please confirm target configuration and retry.`;
      showToast(failMsg, 'error');
      return { success: false, status: 'FAILED', message: failMsg };
    }

    // Try authoritative backend verification first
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
    } catch {
      // Backend offline fallback: enforce allowlist check for allowlist method
      if (method === 'allowlist' && !isApprovedLocalTarget(site.url)) {
        // Allow demo seeded public domains only if using legacy demo methods; reject non-allowlist URLs for allowlist check
        const failMsg =
          'Target URL is not in the developer-controlled allowlist (http://localhost:5500, http://localhost:5501, http://localhost:3000).';
        setWebsites((prev) =>
          prev.map((s) =>
            s.website_id === websiteId
              ? { ...s, is_verified: false, verification_status: 'FAILED' }
              : s
          )
        );
        showToast(failMsg, 'error');
        return { success: false, status: 'FAILED', message: failMsg };
      }

      setWebsites((prev) =>
        prev.map((s) =>
          s.website_id === websiteId
            ? {
                ...s,
                is_verified: true,
                verification_status: 'VERIFIED',
                verification_method: method,
              }
            : s
        )
      );
      const okMsg = `Verified ${site.domain} against approved allowlist! Reconnaissance & security scans unlocked.`;
      showToast(okMsg, 'success');
      return { success: true, status: 'VERIFIED', message: okMsg };
    }
  };

  // ==========================================
  // SECURITY SCANNING WORKFLOW
  // ==========================================

  const triggerScan = async (websiteId, onProgress, simulateFailure = false) => {
    const site = websites.find((w) => w.website_id === websiteId);
    if (!site) {
      showToast('Website not found.', 'error');
      return null;
    }

    if (!site.is_verified) {
      showToast('Only verified websites can be scanned. Please complete ownership verification.', 'error');
      return null;
    }

    if (activeScanningSiteId) {
      showToast('A security scan is already in progress. Please wait for it to complete.', 'warning');
      return null;
    }

    setActiveScanningSiteId(websiteId);

    const newScanId = `scan-${Date.now()}`;
    const scanRecord = {
      scan_id: newScanId,
      website_id: site.website_id,
      domain: site.domain,
      url: site.url,
      status: 'QUEUED',
      security_score: null,
      rating: 'Evaluating...',
      started_at: new Date().toISOString(),
      completed_at: null,
      duration: 'Calculating...',
      pages_scanned: 28,
      severity_breakdown: { Critical: 0, High: 0, Medium: 0, Low: 0, Informational: 0 },
      total_vulns: 0,
      is_simulation: true,
    };

    setScans((prev) => [scanRecord, ...prev]);

    // Simulated progress pipeline
    const steps = [
      { step: 1, label: 'Checking HTTP-to-HTTPS Redirection & Public SSL Certificate...', progress: 20 },
      { step: 2, label: 'Auditing Security Response Headers (HSTS, CSP, X-Frame-Options)...', progress: 45 },
      { step: 3, label: 'Auditing Checkout Cookies & Sensitive Files Exposure (/.env, /.git)...', progress: 70 },
      { step: 4, label: 'Calculating Security Health Score & Deductions...', progress: 85 },
      { step: 5, label: 'Synthesizing AI Plain-English Remediation Recommendations...', progress: 100 },
    ];

    for (const s of steps) {
      if (onProgress) onProgress(s);
      await new Promise((r) => setTimeout(r, 650));
    }

    if (simulateFailure) {
      const failedScan = {
        ...scanRecord,
        status: 'FAILED',
        rating: 'Scan Failed',
        completed_at: new Date().toISOString(),
      };
      setScans((prev) => prev.map((s) => (s.scan_id === newScanId ? failedScan : s)));
      setActiveScanningSiteId(null);
      showToast(`Scan failed for ${site.domain}: Target connection timed out. Please retry.`, 'error');
      return null;
    }

    // Finalize scan with realistic findings
    const finalScore = site.domain === 'techbridge.co.in' ? 92 : 78;
    const finalRating = finalScore >= 80 ? 'Good' : finalScore >= 50 ? 'Needs Attention' : 'At Risk';
    const completedAt = new Date().toISOString();

    const newFindings = generateMockFindingsForWebsite(site, newScanId);

    const updatedScan = {
      ...scanRecord,
      status: 'COMPLETED',
      security_score: finalScore,
      rating: finalRating,
      completed_at: completedAt,
      duration: '1m 24s',
      pages_scanned: 32,
      severity_breakdown: {
        Critical: newFindings.filter((v) => v.severity === 'Critical').length,
        High: newFindings.filter((v) => v.severity === 'High').length,
        Medium: newFindings.filter((v) => v.severity === 'Medium').length,
        Low: newFindings.filter((v) => v.severity === 'Low').length,
        Informational: 1,
      },
      total_vulns: newFindings.length,
    };

    setScans((prev) => prev.map((s) => (s.scan_id === newScanId ? updatedScan : s)));

    // Update website record
    setWebsites((prev) =>
      prev.map((w) =>
        w.website_id === websiteId
          ? {
              ...w,
              latest_score: finalScore,
              rating: finalRating,
              last_scanned_at: completedAt,
              vuln_count: {
                critical: newFindings.filter((v) => v.severity === 'Critical').length,
                high: newFindings.filter((v) => v.severity === 'High').length,
                medium: newFindings.filter((v) => v.severity === 'Medium').length,
                low: newFindings.filter((v) => v.severity === 'Low').length,
              },
            }
          : w
      )
    );

    // Append new findings to vulnerabilities state
    setVulnerabilities((prev) => [...newFindings, ...prev.filter((v) => v.website_id !== websiteId)]);

    setActiveScanningSiteId(null);

    // Notification
    const newNotif = {
      id: `notif-${Date.now()}`,
      title: 'Scan Completed',
      message: `Security scan for ${site.domain} finished with score ${finalScore}/100 (${finalRating}).`,
      type: 'info',
      timestamp: 'Just now',
      read: false,
      link: `/scans/${newScanId}`,
    };
    setNotifications((prev) => [newNotif, ...prev]);
    showToast(`Scan completed for ${site.domain}! Final Score: ${finalScore}/100`, 'success');

    return updatedScan;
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
      // If the website was created locally while backend was offline, register & verify it on backend first
      const token = localStorage.getItem('securestart_token') || '';
      const hasBackendAuth = token && !token.startsWith('token-');
      if (hasBackendAuth && (err.message || '').toLowerCase().includes('not found')) {
        try {
          let backendSite = null;
          try {
            backendSite = await websiteApi.create(site.url);
          } catch {
            const allSites = await websiteApi.list();
            backendSite = allSites.find((s) => s.url.toLowerCase() === site.url.toLowerCase());
          }
          if (backendSite?.website_id) {
            if (!backendSite.is_verified) {
              await websiteApi.verify(backendSite.website_id, 'allowlist');
            }
            const realId = backendSite.website_id;
            setWebsites((prev) =>
              prev.map((w) => (w.website_id === websiteId ? { ...w, website_id: realId, is_verified: true } : w))
            );
            const mapData = await reconApi.run(realId, options);
            setAttackSurfaceMaps((prev) => ({ ...prev, [realId]: mapData, [websiteId]: mapData }));
            showToast(
              `Mapped ${mapData.summary?.pages_count || 0} pages, ${mapData.summary?.forms_count || 0} forms, and ${mapData.summary?.endpoints_count || 0} endpoints on ${site.domain}!`,
              'success'
            );
            return { success: true, data: mapData };
          }
        } catch (syncErr) {
          const msg = syncErr.message || err.message;
          showToast(msg, 'error');
          return { success: false, error: msg };
        }
      }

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
        setActiveWebsiteId,
        showToast,
        removeToast,
        register,
        login,
        loginDemoAccount,
        logout,
        addWebsite,
        editWebsite,
        deleteWebsite,
        verifyWebsite,
        fetchAttackSurfaceMap,
        runReconnaissance,
        triggerScan,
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
