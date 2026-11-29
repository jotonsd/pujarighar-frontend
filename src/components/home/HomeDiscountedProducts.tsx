import { Product } from "@/lib/types";
import HomeDiscountedProductsClient from "./HomeDiscountedProductsClient";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8020";

interface DiscountedResult {
  products: Product[];
  total: number;
}

// Shared by page.tsx (which needs just the `total` count to decide whether
// this section leads the homepage) and this component (which renders the
// first page of results) — same URL/params, so Next's fetch request
// memoization dedupes the two calls within a single render pass instead of
// hitting the backend twice.
export async function getDiscountedProducts(): Promise<DiscountedResult> {
  try {
    const res = await fetch(
      `${API_URL}/api/products/?has_discount=true&is_package=false&page_size=12`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return { products: [], total: 0 };
    const json = await res.json();
    return { products: json.data ?? [], total: json.pagination?.total ?? (json.data?.length ?? 0) };
  } catch {
    return { products: [], total: 0 };
  }
}

export default async function HomeDiscountedProducts() {
  const { products } = await getDiscountedProducts();
  return <HomeDiscountedProductsClient products={products} />;
}
