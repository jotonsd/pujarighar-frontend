import createMiddleware from 'next-intl/middleware'
import { NextRequest, NextResponse } from 'next/server'
import { locales, defaultLocale } from '@/lib/i18n'

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  // 'as-needed': the default locale (bn) is served at the bare path with no
  // prefix (/, /products, ...) instead of always 307-redirecting / -> /bn
  // before anything can load. A request that still hits an explicit /bn/...
  // URL (old bookmark/backlink) is itself redirected by next-intl to the
  // unprefixed canonical path, so nothing existing breaks.
  localePrefix: 'as-needed',
  localeDetection: false,
})

const ADMIN_PATHS       = ['/admin']
const DELIVERY_PATHS    = ['/delivery']
const PROTECTED_PATHS   = ['/profile', '/orders', '/notifications']
const MAINTENANCE_PATHS = ['/maintenance', '/auth/login']

// Exact match or a real sub-path (`${p}/...`) — a plain `startsWith(p)`
// would also match an unrelated sibling route that merely shares the same
// string prefix (e.g. `/delivery` matching `/delivery-area`, a public page
// that has nothing to do with the delivery portal).
function matchesPath(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}
// /orders/<id>/tracking is deliberately public — no-login order tracking
// links shared via SMS/WhatsApp/email land here, and the backend endpoint
// behind it (get_order_tracking) is AllowAny. Everything else under
// /orders (the list, /orders/<id> detail) still requires login.
const PUBLIC_ORDER_PATH = /^\/orders\/[^/]+\/tracking\/?$/

// Cached in-process (single Node server) so we don't hit the backend on every request.
const MAINTENANCE_CACHE_TTL_MS = 10_000
let maintenanceCache = { value: false, expiresAt: 0 }
// Dedupes concurrent callers hitting the middleware in the same instant the
// cache expires — without this, each one reads the stale expiresAt before
// any of them finishes writing the refreshed value back, so they all fire
// their own redundant fetch at once (same pattern as baseApi.ts's shared
// refreshPromise for concurrent 401s).
let inFlight: Promise<boolean> | null = null

async function isMaintenanceMode(): Promise<boolean> {
  const now = Date.now()
  if (now < maintenanceCache.expiresAt) return maintenanceCache.value
  if (inFlight) return inFlight

  inFlight = (async () => {
    let value = false
    try {
      // Correct path is /api/settings/ (see get_site_settings in
      // api/urls.py) — this previously pointed at /api/site-settings/,
      // which has never existed, so this check always got a 404 instead of
      // ever seeing a real maintenance-mode 503.
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/settings/`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      })
      value = res.status === 503
    } catch {
      // Backend unreachable — fail open so a network blip doesn't take down the whole site
      value = false
    }
    maintenanceCache = { value, expiresAt: Date.now() + MAINTENANCE_CACHE_TTL_MS }
    return value
  })()

  try {
    return await inFlight
  } finally {
    inFlight = null
  }
}

function extractLocale(pathname: string): string {
  const segment = pathname.split('/')[1]
  return locales.includes(segment as 'bn' | 'en') ? segment : defaultLocale
}

// With localePrefix: 'as-needed', the default locale (bn) is canonically
// unprefixed — a redirect built as `/${locale}${path}` would manufacture a
// non-canonical /bn/... URL for it, which next-intl would then redirect
// again to strip the prefix. Building redirect targets through this instead
// means a bn redirect goes straight to its final, canonical URL in one hop.
function localizedPath(path: string, locale: string): string {
  return locale === defaultLocale ? path : `/${locale}${path}`
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Canonicalize www -> non-www (avoids duplicate-content / CORS mismatches across hostnames).
  // Read the raw Host header, not request.nextUrl.hostname — the latter doesn't reliably
  // reflect the incoming Host header behind a proxy.
  const hostHeader = request.headers.get('host') ?? ''
  if (hostHeader.startsWith('www.')) {
    const url = request.nextUrl.clone()
    url.hostname = hostHeader.replace(/^www\./, '').split(':')[0]
    // Behind the reverse proxy, request.nextUrl carries the internal PM2 port (e.g. :3003) —
    // clearing it prevents redirecting the browser to an unreachable internal port.
    url.port = ''
    return NextResponse.redirect(url, 308)
  }

  const locale = extractLocale(pathname)

  // Strip locale prefix to get the route
  const pathWithoutLocale = pathname.replace(`/${locale}`, '') || '/'

  // `access_token` is short-lived (1hr) and silently refreshed client-side via
  // `refresh_token` on 401 — so it's not a reliable "is logged in" signal here.
  // `refresh_token` (and `user`) live for the full session (3-30 days), so use that.
  const isLoggedIn = !!request.cookies.get('refresh_token')?.value
  const userRaw    = request.cookies.get('user')?.value
  const userObj    = userRaw ? JSON.parse(userRaw) : null
  // `role` here is the role's `code` — null for both "not logged in" and "a
  // custom (non-system) admin-staff role" (only ADMIN/WAREHOUSE/DELIVERY/
  // CUSTOMER have a fixed code). Used only for the maintenance/POS-redirect
  // shortcuts and the delivery-portal gate below — the admin-path gate no
  // longer makes its allow/deny decision from this cookie snapshot (see
  // comment further down).
  const role = userObj?.role?.code ?? null
  // Any logged-in, non-customer, non-delivery user (ADMIN, WAREHOUSE, or a
  // custom admin-staff role — the latter has a null code, same as a guest,
  // which is why this also checks `userObj` is actually present).
  const isStaff = !!userObj && role !== 'CUSTOMER' && role !== 'DELIVERY'

  // Show maintenance page to everyone except admins (mirrors backend bypass) and login/maintenance routes
  if (
    role !== 'ADMIN' &&
    !MAINTENANCE_PATHS.some((p) => pathWithoutLocale.startsWith(p)) &&
    (await isMaintenanceMode())
  ) {
    return NextResponse.redirect(new URL(localizedPath('/maintenance', locale), request.url))
  }

  // Staff-type users (admin-staff of any kind) never see the public storefront
  // homepage — send them straight to the POS page instead.
  if (pathWithoutLocale === '/' && isStaff) {
    return NextResponse.redirect(new URL(localizedPath('/admin/orders/new', locale), request.url))
  }

  // Redirecting authenticated users away from /auth/login is handled
  // client-side on the login page itself (via a real useGetMeQuery() call),
  // not here — this middleware only sees whether a refresh_token cookie
  // EXISTS, not whether it's still valid, and a stale-but-present cookie
  // would otherwise trap a user who genuinely needs to log in again.

  // Protect customer routes
  if (
    matchesPath(pathWithoutLocale, PROTECTED_PATHS) &&
    !PUBLIC_ORDER_PATH.test(pathWithoutLocale) &&
    !isLoggedIn
  ) {
    return NextResponse.redirect(new URL(localizedPath('/auth/login', locale), request.url))
  }

  // Protect admin routes — only checks isLoggedIn here. The CUSTOMER/DELIVERY
  // exclusion used to also be decided here from the `user` cookie, but that
  // cookie is only as fresh as the last client-side getMe() call, and a
  // request landing here can easily use a snapshot from *before* a role was
  // granted/changed — producing a false 403 that "shouldn't" happen. That
  // finer check now lives in the admin layout itself (AdminLayout.tsx),
  // which asks the backend directly with live data instead of trusting a
  // potentially-stale cookie snapshot.
  if (matchesPath(pathWithoutLocale, ADMIN_PATHS) && !isLoggedIn) {
    return NextResponse.redirect(new URL(localizedPath('/auth/login', locale), request.url))
  }

  // Protect delivery routes — exact match or a real sub-path (`/delivery/...`),
  // not just a shared string prefix, so e.g. `/delivery-area` (a public page)
  // doesn't get caught by a naive `startsWith('/delivery')` check.
  if (matchesPath(pathWithoutLocale, DELIVERY_PATHS)) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL(localizedPath('/auth/login', locale), request.url))
    }
    if (role !== 'DELIVERY') {
      return NextResponse.redirect(new URL(localizedPath('/403', locale), request.url))
    }
  }

  return intlMiddleware(request)
}

export const config = {
  // /t/<code> short links must skip intlMiddleware entirely — otherwise it
  // treats /t/CODE as an app route and rewrites/redirects it for locale
  // resolution, which doesn't match the /t/:code rewrite in next.config.mjs
  // and 404s.
  matcher: ['/((?!api|t/|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
