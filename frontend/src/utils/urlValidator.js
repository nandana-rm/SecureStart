/**
 * Website URL Validator & Allowlist Checker for SecureStart (PRD F-1.2 & F-1.3)
 * - Permits exact approved local test targets (ports 5500, 5501, 3000)
 * - Strictly rejects arbitrary localhost ports, loopback IPs, private RFC 1918 networks,
 *   link-local addresses, and internal TLDs.
 */

export const APPROVED_LOCAL_TARGETS = [
  'http://localhost:5500',
  'http://localhost:5501',
  'http://localhost:3000',
];

export function normalizeTargetUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') return '';
  let urlString = rawInput.trim();
  if (!urlString) return '';

  if (!/^https?:\/\//i.test(urlString)) {
    if (/^localhost(:\d+)?(\/|$)/i.test(urlString)) {
      urlString = `http://${urlString}`;
    } else {
      urlString = `https://${urlString}`;
    }
  }

  try {
    const parsed = new URL(urlString);
    const scheme = parsed.protocol.toLowerCase();
    const hostname = parsed.hostname.toLowerCase();
    const port = parsed.port;
    const includePort =
      port && !((scheme === 'http:' && port === '80') || (scheme === 'https:' && port === '443'));
    return `${scheme}//${hostname}${includePort ? `:${port}` : ''}`;
  } catch {
    return '';
  }
}

export function isApprovedLocalTarget(rawInput) {
  const normalized = normalizeTargetUrl(rawInput);
  return APPROVED_LOCAL_TARGETS.includes(normalized);
}

export function validateWebsiteUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') {
    return { valid: false, error: 'Please enter a website URL.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Website URL cannot be empty.' };
  }

  let urlString = trimmed;
  if (!/^https?:\/\//i.test(urlString)) {
    if (/^localhost(:\d+)?(\/|$)/i.test(urlString)) {
      urlString = `http://${urlString}`;
    } else {
      urlString = `https://${urlString}`;
    }
  }

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return {
      valid: false,
      error: 'Please enter a valid website URL (e.g. http://localhost:5500 or https://yourwebsite.com).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'URL must use http:// or https:// protocol.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname) {
    return {
      valid: false,
      error: 'Invalid URL: Missing hostname.',
    };
  }

  const normalized = normalizeTargetUrl(urlString);

  // 1. Exact developer-controlled allowlist for local prototype targets (PRD F-1.3)
  if (APPROVED_LOCAL_TARGETS.includes(normalized)) {
    return {
      valid: true,
      domain: parsed.host.toLowerCase(),
      url: normalized,
      isAllowlistedLocal: true,
    };
  }

  // 2. Strictly reject arbitrary localhost ports and loopback names
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]'
  ) {
    return {
      valid: false,
      error:
        'Arbitrary localhost ports and loopback addresses are blocked. Only approved test targets (ports 5500, 5501, 3000) or public domains are permitted.',
    };
  }

  // 3. Reject internal / private TLDs
  const privateTlds = ['.local', '.internal', '.lan', '.home', '.test', '.example', '.invalid', '.onion'];
  if (privateTlds.some((tld) => hostname.endsWith(tld))) {
    return {
      valid: false,
      error: 'Internal, local, and test network domains cannot be scanned.',
    };
  }

  // 4. Reject private IPv4 ranges
  const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  const ipMatch = hostname.match(ipv4Regex);
  if (ipMatch) {
    const octets = [
      parseInt(ipMatch[1], 10),
      parseInt(ipMatch[2], 10),
      parseInt(ipMatch[3], 10),
      parseInt(ipMatch[4], 10),
    ];

    if (octets.some((o) => o > 255)) {
      return { valid: false, error: 'Invalid IP address.' };
    }

    if (
      octets[0] === 127 ||
      octets[0] === 10 ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) ||
      (octets[0] === 169 && octets[1] === 254) ||
      octets[0] === 0
    ) {
      return {
        valid: false,
        error: 'Private, loopback, and link-local IP addresses are strictly prohibited.',
      };
    }
  }

  // 5. Public domain structure validation
  if (!hostname.includes('.')) {
    return {
      valid: false,
      error: 'Please enter a complete domain name (e.g. yourstore.com) or an approved local URL.',
    };
  }

  const parts = hostname.split('.');
  const tld = parts[parts.length - 1];
  if (!/^[a-z]{2,}$/i.test(tld)) {
    return {
      valid: false,
      error: 'Please enter a valid top-level domain extension (e.g. .com, .in, .org).',
    };
  }

  if (!/^[a-z0-9.-]+$/i.test(hostname)) {
    return {
      valid: false,
      error: 'Domain contains invalid characters. Only letters, numbers, hyphens, and dots are allowed.',
    };
  }

  return {
    valid: true,
    domain: parsed.host.toLowerCase(),
    url: normalized,
    isAllowlistedLocal: false,
  };
}

export function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Never';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Never';

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}
