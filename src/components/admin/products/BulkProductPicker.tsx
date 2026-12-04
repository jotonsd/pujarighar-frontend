"use client";

import { useEffect, useState } from "react";
import { FloatingInput, FloatingSelect, Checkbox } from "@/components/ui/forms";
import Pagination from "@/components/ui/Pagination";
import { useGetProductsQuery } from "@/api/products/productsApi";
import { useGetCategoriesQuery } from "@/api/categories/categoriesApi";
import { useGetBrandsQuery } from "@/api/brands/brandsApi";
import { Product } from "@/lib/types";
import { formatAmount } from "@/utils/format";
import { X } from "lucide-react";

// Shared multi-select product picker (search/category/brand filter + a
// checkbox list with select-all) — originally built inline for
// DiscountForm's bulk-discount flow, pulled out so other bulk-by-product
// features (e.g. the Marketing image export) can reuse the exact same UI
// instead of rebuilding it.
export default function BulkProductPicker({
  selected,
  onToggle,
  onClear,
  onSelectAll,
  onDeselectAll,
  locale,
  onProductsSeen,
  excludeOutOfStock,
}: {
  selected: Set<string>;
  onToggle: (id: string) => void;
  onClear: () => void;
  onSelectAll: (ids: string[]) => void;
  onDeselectAll: (ids: string[]) => void;
  locale: string;
  // Fires with every page of results as they load — lets a caller that
  // needs more than just the id (e.g. to preview a selected product's own
  // images) build its own {id: Product} lookup, without this picker having
  // to know what any particular caller wants to do with that data.
  onProductsSeen?: (products: Product[]) => void;
  // Hides products with zero stock_on_hand from the list entirely — off by
  // default (DiscountForm's bulk-discount flow still wants to show every
  // product regardless of stock), opt in per use case (e.g. the Marketing
  // image export, where advertising an out-of-stock item makes no sense).
  excludeOutOfStock?: boolean;
}) {
  const isBn = locale === "bn";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [page, setPage] = useState(1);

  const { data: rawProducts, isLoading } = useGetProductsQuery({
    page, page_size: 1000, search, category: category || undefined, brand: brand || undefined, is_package: "false",
  });
  const { data: categories = [] } = useGetCategoriesQuery();
  const { data: brands = [] } = useGetBrandsQuery();

  const products = rawProducts && excludeOutOfStock
    ? { ...rawProducts, data: rawProducts.data.filter(p => parseFloat(p.stock_on_hand) > 0) }
    : rawProducts;

  useEffect(() => {
    if (products?.data && onProductsSeen) onProductsSeen(products.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-2">
      <FloatingInput
        label={isBn ? "পণ্য খুঁজুন" : "Search products"}
        value={search}
        onChange={e => { setSearch(e.target.value); resetPage(); }}
      />
      <div className="grid grid-cols-2 gap-2">
        <FloatingSelect
          label={isBn ? "কেটাগরি" : "Category"}
          value={category}
          onChange={val => { setCategory(val); resetPage(); }}
          showClearButton={!!category}
          onClear={() => { setCategory(""); resetPage(); }}
        >
          <option value="">{isBn ? "সব কেটাগরি" : "All categories"}</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{isBn ? c.name_bn : c.name_en}</option>
          ))}
        </FloatingSelect>
        <FloatingSelect
          label={isBn ? "ব্র্যান্ড" : "Brand"}
          value={brand}
          onChange={val => { setBrand(val); resetPage(); }}
          showClearButton={!!brand}
          onClear={() => { setBrand(""); resetPage(); }}
        >
          <option value="">{isBn ? "সব ব্র্যান্ড" : "All brands"}</option>
          {brands.map(b => (
            <option key={b.id} value={b.id}>{isBn ? b.name_bn : b.name_en}</option>
          ))}
        </FloatingSelect>
      </div>

      {selected.size > 0 && (
        <div className="flex items-center justify-between px-3 py-2 bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-800 rounded-lg text-xs">
          <span className="text-amber-700 dark:text-amber-400 font-semibold">
            {isBn ? `${selected.size}টি পণ্য নির্বাচিত` : `${selected.size} product(s) selected`}
          </span>
          <button type="button" onClick={onClear} className="text-muted hover:text-red-600 dark:hover:text-red-400 inline-flex items-center gap-1">
            <X className="w-3 h-3" /> {isBn ? "মুছুন" : "Clear"}
          </button>
        </div>
      )}

      <div className="border border-border rounded-lg max-h-64 overflow-y-auto divide-y divide-gray-50">
        {isLoading ? (
          <p className="text-center text-xs text-muted py-6">{isBn ? "লোড হচ্ছে..." : "Loading..."}</p>
        ) : products?.data?.length ? (
          <>
            {(() => {
              const visibleIds = products.data.map(p => p.id);
              const allSelected = visibleIds.every(id => selected.has(id));
              return (
                <label className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-surface-alt bg-background sticky top-0 z-[1]">
                  <Checkbox
                    checked={allSelected}
                    onChange={() => (allSelected ? onDeselectAll(visibleIds) : onSelectAll(visibleIds))}
                    label=""
                  />
                  <span className="text-sm font-medium text-muted">
                    {isBn ? `সব নির্বাচন করুন (${visibleIds.length}টি)` : `Select all (${visibleIds.length})`}
                  </span>
                </label>
              );
            })()}
            {products.data.map(p => (
              <label key={p.id} className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-surface-alt">
                <Checkbox checked={selected.has(p.id)} onChange={() => onToggle(p.id)} label="" />
                {p.images?.[0]?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.images[0].image} alt="" className="w-8 h-8 rounded-md object-cover border border-border shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-md border border-border bg-background shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="truncate text-sm text-muted">{isBn ? p.name_bn : p.name_en}</div>
                  <div className="text-[11px] text-muted font-mono">{p.sku}</div>
                </div>
                <div className="text-xs font-semibold text-muted shrink-0">{formatAmount(p.unit_price, locale)}</div>
              </label>
            ))}
          </>
        ) : (
          <p className="text-center text-xs text-muted py-6">{isBn ? "কোনো পণ্য পাওয়া যায়নি" : "No products found"}</p>
        )}
      </div>

      {products && (products.pagination.total_pages ?? 1) > 1 && (
        <Pagination page={page} totalPages={products.pagination.total_pages ?? 1} onPageChange={setPage} />
      )}
    </div>
  );
}
