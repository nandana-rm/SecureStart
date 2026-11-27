/**
 * Comprehensive Website URL & Domain Validator for SecureStart
 * Validates public HTTP/HTTPS URLs and strictly rejects:
 * - Localhost (localhost, 127.0.0.1, ::1)
 * - Private network ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16)
 * - Link-local and loopback addresses (169.254.0.0/16)
 * - Internal/local TLDs (.local, .internal, .lan, .test)
 * - Malformed domains
 */

export function validateWebsiteUrl(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') {
    return { valid: false, error: 'Please enter a website URL.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, error: 'Website URL cannot be empty.' };
  }

  // Prepend https:// if protocol is omitted
  let urlString = trimmed;
  if (!/^https?:\/\//i.test(urlString)) {
    urlString = `https://${urlString}`;
  }

  let parsed;
  try {
    parsed = new URL(urlString);
  } catch {
    return {
      valid: false,
      error: 'Please enter a valid website address (e.g. https://yourwebsite.com).',
    };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (!hostname) {
    return {
      valid: false,
      error: 'Invalid URL: Missing domain name.',
    };
  }

  // 1. Check for localhost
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
      error: 'Localhost and loopback addresses cannot be assessed by SecureStart. Please enter a public domain name.',
    };
  }

  // 2. Check for private/local TLDs
  const privateTlds = ['.local', '.internal', '.lan', '.home', '.test', '.example', '.invalid', '.onion'];
  if (privateTlds.some((tld) => hostname.endsWith(tld))) {
    return {
      valid: false,
      error: 'Internal, local, and test network domains cannot be scanned. Please provide a live, public domain name.',
    };
  }

  // 3. Check for IPv4 addresses and private network ranges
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

    // Loopback (127.0.0.0/8)
    if (octets[0] === 127) {
      return {
        valid: false,
        error: 'Loopback IP addresses (127.x.x.x) cannot be scanned. Please provide a public domain name.',
      };
    }

    // 10.0.0.0/8 (RFC 1918)
    if (octets[0] === 10) {
      return {
        valid: false,
        error: 'Private network addresses (10.x.x.x) are not publicly accessible. Please enter a public domain name.',
      };
    }

    // 172.16.0.0/12 (RFC 1918: 172.16.0.0 – 172.31.255.255)
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
      return {
        valid: false,
        error: 'Private network addresses (172.16–31.x.x) are not publicly accessible. Please enter a public domain name.',
      };
    }

    // 192.168.0.0/16 (RFC 1918)
    if (octets[0] === 192 && octets[1] === 168) {
      return {
        valid: false,
        error: 'Private local network addresses (192.168.x.x) cannot be scanned. Please enter a public domain name.',
      };
    }

    // 169.254.0.0/16 (Link-local)
    if (octets[0] === 169 && octets[1] === 254) {
      return {
        valid: false,
        error: 'Link-local addresses (169.254.x.x) cannot be scanned. Please enter a public domain name.',
      };
    }

    // 0.0.0.0/8
    if (octets[0] === 0) {
      return {
        valid: false,
        error: 'Invalid IP address (0.0.0.0). Please enter a public domain name.',
      };
    }
  }

  // 4. Must have a valid dot structure (e.g. yourstore.com or store.in)
  if (!hostname.includes('.')) {
    return {
      valid: false,
      error: 'Please enter a complete domain name with an extension (e.g. yourwebsite.com or store.in).',
    };
  }

  // Ensure TLD is at least 2 chars and only letters
  const parts = hostname.split('.');
  const tld = parts[parts.length - 1];
  if (!/^[a-z]{2,}$/i.test(tld)) {
    return {
      valid: false,
      error: 'Please enter a valid top-level domain extension (e.g. .com, .in, .org).',
    };
  }

  // Ensure domain characters are valid (alphanumeric, hyphens, dots)
  if (!/^[a-z0-9.-]+$/i.test(hostname)) {
    return {
      valid: false,
      error: 'Domain contains invalid characters. Only letters, numbers, hyphens and dots are allowed.',
    };
  }

  const cleanUrl = `${parsed.protocol}//${hostname}`;
  return {
    valid: true,
    domain: hostname,
    url: cleanUrl,
  };
}
