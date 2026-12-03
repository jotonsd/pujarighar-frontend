import OfferBanners from "@/components/products/OfferBanners";
import ShopAppQrCard from "@/components/products/ShopAppQrCard";
import { Brand, Category, Product } from "@/lib/types";
import type { Metadata } from "next";
import { localizedUrl } from "@/lib/i18n";
import ProductsPageClient from "./ProductsPageClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://pujarighar.com";
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8020";

// Uses useSearchParams (filters) client-side — keep dynamic to avoid a static-export CSR bailout.
export const dynamic = "force-dynamic";

interface Props {
  params: { locale: string };
  searchParams: { [key: string]: string | string[] | undefined };
}

async function getSelectedCategory(searchParams: Props["searchParams"]): Promise<Category | null> {
  const categoryId = typeof searchParams.category === "string" ? searchParams.category : "";
  if (!categoryId) return null;
  try {
    const res = await fetch(`${API_URL}/api/categories/`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const json = await res.json();
    const categories: Category[] = json.data ?? [];
    return categories.find(c => c.id === categoryId) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const locale = params.locale;
  const isBn = locale === "bn";
  const category = await getSelectedCategory(searchParams);

  const canonical = typeof searchParams.category === "string"
    ? `${localizedUrl(SITE_URL, locale, `/products?category=${searchParams.category}`)}`
    : `${localizedUrl(SITE_URL, locale, `/products`)}`;

  if (category) {
    const title = (isBn ? category.seo_title_bn : category.seo_title_en) || (isBn ? category.name_bn : category.name_en);
    const description = (isBn ? category.meta_description_bn : category.meta_description_en) ||
      (isBn ? `${category.name_bn} — পূজারিঘরের সকল পণ্য দেখুন` : `Browse all ${category.name_en} products from PujariGhar`);
    return {
      title: `${title} | PujariGhar`,
      description,
      alternates: { canonical },
    };
  }

  return {
    title: isBn ? "পূজার সামগ্রী | PujariGhar" : "Puja Items in Bangladesh | PujariGhar",
    description: isBn
      ? "বাংলাদেশে পূজার সামগ্রী কিনুন পূজারিঘর থেকে — সকল পূজার জিনিসপত্র দেখুন ও ফিল্টার করুন মূল্য, কেটাগরি ও ব্র্যান্ড অনুযায়ী।"
      : "Buy puja items in Bangladesh from PujariGhar — browse and filter all pooja samagri by price, category, and brand.",
    keywords: isBn
      ? ["পূজার সামগ্রী", "পূজারিঘর", "বাংলাদেশে পূজার সামগ্রী", "পূজার জিনিসপত্র"]
      : ["puja items", "pujarighar", "puja items in bangladesh", "pooja samagri"],
    alternates: {
      canonical,
      languages: {
        bn: `${SITE_URL}/bn/products`,
        en: `${SITE_URL}/en/products`,
      },
    },
  };
}

async function getInitialProducts(searchParams: Props["searchParams"]): Promise<{
  products: Product[];
  totalPages: number;
}> {
  const search = typeof searchParams.search === "string" ? searchParams.search : "";
  const category = typeof searchParams.category === "string" ? searchParams.category : "";
  const brand = typeof searchParams.brand === "string" ? searchParams.brand : "";
  const minPrice = typeof searchParams.min_price === "string" ? searchParams.min_price : "";
  const maxPrice = typeof searchParams.max_price === "string" ? searchParams.max_price : "";
  const ordering = typeof searchParams.ordering === "string" ? searchParams.ordering : "";
  const badges = typeof searchParams.badges === "string" ? searchParams.badges : "";
  const offers = searchParams.offers === "true";

  // Every filter the client can apply must be reflected here too — otherwise
  // the server seeds page 1 of the UNFILTERED list while the client goes on
  // to fetch the actually-filtered page 1, and the mismatch (wrong seeded
  // total_pages driving "hasMore" before the real data arrives) causes the
  // infinite-scroll sentinel to advance past page 1 before it's even loaded,
  // permanently orphaning the real results.
  const p = new URLSearchParams({ page: "1", page_size: "40", is_package: "false" });
  if (search) p.set("search", search);
  if (category) p.set("category", category);
  if (brand) p.set("brand", brand);
  if (minPrice) p.set("min_price", minPrice);
  if (maxPrice) p.set("max_price", maxPrice);
  if (ordering) p.set("ordering", ordering);
  if (badges) p.set("badges", badges);
  if (offers) p.set("has_discount", "true");

  try {
    const res = await fetch(`${API_URL}/api/products/?${p}`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return { products: [], totalPages: 1 };
    const json = await res.json();
    return {
      products: json.data ?? [],
      totalPages: json.pagination?.total_pages ?? 1,
    };
  } catch {
    return { products: [], totalPages: 1 };
  }
}

async function getCategories(): Promise<Category[]> {
  try {
    const res = await fetch(`${API_URL}/api/categories/`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

async function getBrands(): Promise<Brand[]> {
  try {
    const res = await fetch(`${API_URL}/api/brands/`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data ?? [];
  } catch {
    return [];
  }
}

export default async function ProductsPage({ params, searchParams }: Props) {
  const isBn = params.locale === "bn";
  const [{ products, totalPages }, categories, brands] = await Promise.all([
    getInitialProducts(searchParams),
    getCategories(),
    getBrands(),
  ]);

  const categoryId = typeof searchParams.category === "string" ? searchParams.category : "";
  const selectedCategory = categoryId ? categories.find(c => c.id === categoryId) ?? null : null;
  const categoryDescription = selectedCategory
    ? (isBn ? selectedCategory.description_bn : selectedCategory.description_en)
    : "";

  return (
    <>
      <ProductsPageClient
        initialProducts={products}
        initialTotalPages={totalPages}
        initialCategories={categories}
        initialBrands={brands}
        offerBanners={<OfferBanners />}
        appQrCard={<ShopAppQrCard />}
      />
      {selectedCategory && categoryDescription && (
        <div className="max-w-6xl mx-auto px-4 py-8">
          <div className="prose prose-sm sm:prose-base max-w-none text-muted whitespace-pre-line">
            {categoryDescription}
          </div>
        </div>
      )}
    </>
  );
}
