const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pujarighar.com";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8020";

interface Category {
  slug: string;
  name_en: string;
  name_bn: string;
}

async function fetchTopCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_URL}/api/categories/`, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

// llms.txt (see llmstxt.org) — a plain-text/markdown summary of the site for
// AI crawlers/assistants to read, the same role robots.txt plays for search
// crawlers. Not Next.js's own file convention (no built-in llms.ts the way
// robots.ts/sitemap.ts are) — a plain route handler serving text/plain.
export async function GET() {
  const categories = await fetchTopCategories();

  const categoryLines = categories
    .map(c => `- [${c.name_en || c.name_bn}](${SITE_URL}/en/products?category=${c.slug})`)
    .join("\n");

  const body = `# PujariGhar

> PujariGhar is an online store in Bangladesh selling puja (Hindu worship) items and accessories — idols, incense, puja samagri, and related religious products — with home delivery nationwide.

## Key pages
- [Homepage](${SITE_URL}/en)
- [All Products](${SITE_URL}/en/products)
- [Packages](${SITE_URL}/en/packages)
- [Blog](${SITE_URL}/en/blog)
- [FAQ](${SITE_URL}/en/faq)
- [Order Tracking](${SITE_URL}/en/track)
- [Delivery Areas](${SITE_URL}/en/delivery-area)

## Categories
${categoryLines || "- See /en/products for the full category list"}

## Policies
- [Privacy Policy](${SITE_URL}/en/privacy-policy)
- [Terms of Service](${SITE_URL}/en/terms-of-service)
- [Return Policy](${SITE_URL}/en/return-policy)

## Full site map
See ${SITE_URL}/sitemap.xml for the complete, up-to-date list of product and blog pages.
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
