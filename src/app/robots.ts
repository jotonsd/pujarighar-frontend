import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pujarighar.com";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Each of these needs both forms: the locale-prefixed path (/en/admin/)
        // AND the bare path (/admin/) — the default locale (bn) is served
        // unprefixed (middleware's localePrefix: 'as-needed'), so a pattern
        // requiring a /*/ segment before the real path would silently stop
        // matching the bn version of every one of these once the prefix
        // disappeared.
        disallow: [
          "/*/admin/", "/admin/",
          "/*/delivery/", "/delivery/",
          "/*/cart", "/cart",
          "/*/orders", "/orders",
          "/*/notifications", "/notifications",
          "/*/profile", "/profile",
          "/*/auth/", "/auth/",
          "/*/payment/", "/payment/",
          "/*/403", "/403",
          "/*/maintenance", "/maintenance",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
