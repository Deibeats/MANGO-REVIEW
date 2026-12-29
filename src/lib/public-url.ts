/**
 * Always returns the clean public production origin when copying client-facing links.
 * Prevents accidentally sharing Vercel preview/deployment-hash URLs
 * (e.g. `mango-review-ck6ikz1h5-edavidbkp-6438.vercel.app`) which are locked behind Vercel SSO.
 */
const DEFAULT_PRODUCTION_ORIGIN =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '') || 'https://app.mangoamargo.mx';

export function isVercelPreviewHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h.endsWith('.vercel.app')) return false;
  // Production alias is `mango-review.vercel.app`; deployment hashes contain extra segments like `mango-review-xxxxx-team.vercel.app`
  return h !== 'mango-review.vercel.app';
}

export function getPublicAppOrigin(): string {
  if (typeof window === 'undefined') return DEFAULT_PRODUCTION_ORIGIN;
  const { origin, hostname } = window.location;
  // Rewrite any Vercel preview hash or old vercel.app hostname to the branded custom domain
  if (isVercelPreviewHost(hostname) || hostname.toLowerCase() === 'mango-review.vercel.app') {
    return DEFAULT_PRODUCTION_ORIGIN;
  }
  return origin;
}

export function buildPublicShareUrl(pathname: string): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${getPublicAppOrigin()}${cleanPath}`;
}
