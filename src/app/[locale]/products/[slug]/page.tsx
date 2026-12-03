import { getMerchantReturnPolicy, getShippingDetails, getBreadcrumbListSchema } from "@/lib/structuredData";
import OfferBanners from "@/components/products/OfferBanners";
import type { Metadata } from "next";
import { localizedUrl } from "@/lib/i18n";
import { notFound, redirect } from "next/navigation";
import ProductDetailClient from "./ProductDetailClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pujarighar.com";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8020";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ProductImage {
  image: string;
}

interface ProductDetail {
  id: string;
  slug: string;
  name_bn: string;
  name_en: string;
  description_bn: string | null;
  description_en: string | null;
  sku: string;
  brand_name_en: string | null;
  category_name_bn: string | null;
  category_name_en: string | null;
  unit_price: string;
  effective_price: string;
  active_discount_type: string | null;
  stock_on_hand: string;
  images: ProductImage[];
  average_rating: number | null;
  review_count: number;
  seo_title_bn: string;
  seo_title_en: string;
  meta_description_bn: string;
  meta_description_en: string;
  canonical_url: string;
}

interface Props {
  params: { locale: string; slug: string };
}

async function getProduct(slugOrId: string): Promise<ProductDetail | null> {
  try {
    const path = UUID_RE.test(slugOrId)
      ? `/api/products/${slugOrId}/`
      : `/api/products/slug/${slugOrId}/`;
    const res = await fetch(`${API_URL}${path}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data ?? null;
  } catch {
    return null;
  }
}

async function getDeliveryCharges(): Promise<{ inside_dhaka: string; outside_dhaka: string } | null> {
  try {
    const res = await fetch(`${API_URL}/api/delivery-charges/`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.slug);
  const isBn = params.locale === "bn";

  if (!product) {
    return {
      title: isBn ? "পণ্য পাওয়া যায়নি | পূজারিঘর" : "Product Not Found | PujariGhar",
    };
  }

  const url = product.canonical_url || localizedUrl(SITE_URL, params.locale, `/products/${product.slug}`);
  const name = isBn ? product.name_bn : product.name_en;
  const seoTitle = (isBn ? product.seo_title_bn : product.seo_title_en) || name;
  const rawDesc = (isBn ? product.meta_description_bn : product.meta_description_en) ||
    (isBn ? product.description_bn : product.description_en) || "";
  const description = (rawDesc || (isBn ? `${name} — পূজারিঘর থেকে অর্ডার করুন` : `Buy ${name} online from PujariGhar`)).slice(0, 160);
  const image = product.images?.[0]?.image;

  return {
    title: `${seoTitle} | PujariGhar`,
    description,
    alternates: {
      canonical: url,
      languages: {
        bn: localizedUrl(SITE_URL, "bn", `/products/${product.slug}`),
        en: localizedUrl(SITE_URL, "en", `/products/${product.slug}`),
      },
    },
    openGraph: {
      title: seoTitle,
      description,
      url,
      type: "website",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function ProductDetailPage({ params }: Props) {
  const [product, deliveryCharges] = await Promise.all([
    getProduct(params.slug),
    getDeliveryCharges(),
  ]);

  if (!product) notFound();

  // Old UUID-based links (already indexed by Google) redirect to the canonical slug URL.
  if (UUID_RE.test(params.slug)) {
    redirect(`/${params.locale}/products/${product.slug}`);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: params.locale === "bn" ? product.name_bn : product.name_en,
    image: product.images?.map(img => img.image) ?? [],
    description: ((params.locale === "bn" ? product.description_bn : product.description_en) || "").slice(0, 500),
    sku: product.sku,
    ...(product.brand_name_en ? { brand: { "@type": "Brand", name: product.brand_name_en } } : {}),
    offers: {
      "@type": "Offer",
      url: `${localizedUrl(SITE_URL, params.locale, `/products/${product.slug}`)}`,
      priceCurrency: "BDT",
      price: product.active_discount_type ? product.effective_price : product.unit_price,
      availability: Number(product.stock_on_hand) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      hasMerchantReturnPolicy: getMerchantReturnPolicy(),
      shippingDetails: getShippingDetails(deliveryCharges),
    },
    ...(product.average_rating && product.review_count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.average_rating,
            reviewCount: product.review_count,
          },
        }
      : {}),
  };

  const isBn = params.locale === "bn";
  const breadcrumbSchema = getBreadcrumbListSchema([
    { name: isBn ? "হোম" : "Home", url: `${localizedUrl(SITE_URL, params.locale, "/")}` },
    { name: isBn ? "সকল পণ্য" : "Products", url: `${localizedUrl(SITE_URL, params.locale, `/products`)}` },
    ...(product.category_name_bn || product.category_name_en
      ? [{
          name: (isBn ? product.category_name_bn : product.category_name_en) ?? "",
          url: `${localizedUrl(SITE_URL, params.locale, `/products`)}`,
        }]
      : []),
    { name: isBn ? product.name_bn : product.name_en, url: `${localizedUrl(SITE_URL, params.locale, `/products/${product.slug}`)}` },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <ProductDetailClient id={product.id} offerBanners={<OfferBanners />} />
    </>
  );
}
