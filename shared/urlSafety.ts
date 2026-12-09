// Shared URL validation and safe external-link policy (W1-P4 / AC-CR-SEC-007 / AT-138).

const MAX_URL_LENGTH = 2048;
// ASCII control characters + bidi/zero-width deceptive Unicode characters.
const UNSAFE_URL_CHARS = /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;

export const SAFE_EXTERNAL_LINK_REL = 'noopener noreferrer' as const;

export interface SafeUrlOptions {
  allowMailto?: boolean;
  allowRelative?: boolean;
}

export function sanitizeSafeUrl(
  raw: unknown,
  options: SafeUrlOptions = {},
): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (UNSAFE_URL_CHARS.test(trimmed)) return null;

  const allowRelative = options.allowRelative !== false;
  const allowMailto = options.allowMailto === true;

  // Reject protocol-relative and backslash host-spoofing forms (//evil.com, /\evil.com, \/evil.com).
  if (/^[/\\]{2}/.test(trimmed) || /^\/\\/.test(trimmed) || /^\\\//.test(trimmed)) {
    return null;
  }

  // Allow strictly rooted relative paths (/path/to/resource) without backslashes.
  if (trimmed.startsWith('/')) {
    if (!allowRelative || trimmed.includes('\\')) return null;
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const protocol = parsed.protocol.toLowerCase();

  if (protocol === 'mailto:') {
    if (!allowMailto) return null;
    const address = parsed.pathname.trim();
    if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
    return parsed.href;
  }

  if (protocol !== 'https:' && protocol !== 'http:') {
    return null;
  }

  // Block embedded credentials (https://trusted.example@evil.example).
  if (parsed.username || parsed.password) {
    return null;
  }

  if (!parsed.hostname) return null;
  return parsed.href;
}

export function getSafeExternalLinkProps(
  raw: unknown,
  options: Omit<SafeUrlOptions, 'allowRelative'> = {},
): { href: string; target: '_blank'; rel: typeof SAFE_EXTERNAL_LINK_REL } | null {
  const href = sanitizeSafeUrl(raw, { ...options, allowRelative: false });
  if (!href) return null;
  return {
    href,
    target: '_blank',
    rel: SAFE_EXTERNAL_LINK_REL,
  };
}
