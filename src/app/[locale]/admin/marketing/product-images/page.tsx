"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import Cookies from "js-cookie";
import { Download, ImageDown, Loader2 } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import BulkProductPicker from "@/components/admin/products/BulkProductPicker";
import { Product, ProductImage } from "@/lib/types";
import { localName } from "@/utils/format";
import { toast } from "@/store/toastStore";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// Mirrors the backend's _image_variant_in_stock exactly (same reasoning:
// an image tagged to one color/variant can still be out of stock even
// while the product's own aggregate stock_on_hand is positive from a
// DIFFERENT variant) — so the preview never shows a photo the ZIP itself
// would leave out.
function isImageInStock(product: Product, image: ProductImage): boolean {
  if (parseFloat(product.stock_on_hand) <= 0) return false;
  if (!image.visual_value) return true;
  const matchingVariants = product.variants.filter(v =>
    v.attribute_values.some(av => av.value_id === image.visual_value),
  );
  if (matchingVariants.length === 0) return true;
  return matchingVariants.some(v => parseFloat(v.stock_on_hand) > 0);
}

export default function ProductImagesExportPage() {
  const locale = useLocale();
  const isBn = locale === "bn";

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Every product BulkProductPicker has shown while the admin was browsing
  // — not just the selected ones — since the picker only ever hands back
  // plain ids on selection, not full product data. Looking a selected id up
  // here works because you can only select something you've already seen
  // rendered in the list.
  const [seenProducts, setSeenProducts] = useState<Map<string, Product>>(new Map());
  const [downloading, setDownloading] = useState(false);

  const toggleSelected = (id: string) =>
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const selectAllIds = (ids: string[]) => setSelectedIds(prev => new Set([...prev, ...ids]));
  const deselectAllIds = (ids: string[]) =>
    setSelectedIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.delete(id));
      return next;
    });

  const handleProductsSeen = (products: Product[]) => {
    setSeenProducts(prev => {
      const next = new Map(prev);
      products.forEach(p => next.set(p.id, p));
      return next;
    });
  };

  const selectedProducts = Array.from(selectedIds)
    .map(id => seenProducts.get(id))
    .filter((p): p is Product => !!p);
  const inStockImages = (p: Product) => (p.images ?? []).filter(img => isImageInStock(p, img));
  const totalImageCount = selectedProducts.reduce((sum, p) => sum + inStockImages(p).length, 0);

  const handleDownload = async () => {
    if (selectedIds.size === 0) return;
    setDownloading(true);
    try {
      const token = Cookies.get("access_token");
      const res = await fetch(`${API_BASE}/api/marketing/product-images-zip/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ product_ids: Array.from(selectedIds) }),
      });
      if (!res.ok) throw new Error("Failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "product-images.zip";
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isBn ? "ছবি ডাউনলোড হয়েছে" : "Images downloaded");
    } catch {
      toast.error(isBn ? "ডাউনলোড ব্যর্থ হয়েছে" : "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={isBn ? "পণ্যের ছবি ডাউনলোড" : "Product Images Download"}
        description={
          isBn
            ? "বিজ্ঞাপনের জন্য একাধিক পণ্য নির্বাচন করে তাদের সব ছবি একসাথে ZIP ফাইলে ডাউনলোড করুন"
            : "Pick several products and download all their images bundled into one ZIP — handy for ad creatives"
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card">
          <h2 className="font-semibold text-body mb-3">{isBn ? "পণ্য নির্বাচন করুন" : "Select Products"}</h2>
          <BulkProductPicker
            selected={selectedIds}
            onToggle={toggleSelected}
            onClear={() => setSelectedIds(new Set())}
            onSelectAll={selectAllIds}
            onDeselectAll={deselectAllIds}
            onProductsSeen={handleProductsSeen}
            locale={locale}
            excludeOutOfStock
          />
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-body">{isBn ? "ছবির প্রিভিউ" : "Image Preview"}</h2>
            {selectedProducts.length > 0 && (
              <span className="text-xs text-muted">
                {isBn
                  ? `${selectedProducts.length}টি পণ্য · ${totalImageCount}টি ছবি`
                  : `${selectedProducts.length} products · ${totalImageCount} images`}
              </span>
            )}
          </div>

          {selectedProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-12 text-muted">
              <ImageDown className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm">
                {isBn ? "বাম পাশ থেকে পণ্য নির্বাচন করলে এখানে ছবি দেখা যাবে" : "Select products on the left to preview their images here"}
              </p>
            </div>
          ) : (
            <div className="space-y-4 max-h-[28rem] overflow-y-auto pr-1">
              {selectedProducts.map(p => (
                <div key={p.id}>
                  <p className="text-xs font-medium text-muted mb-1.5 truncate">{localName(p.name_bn, p.name_en, isBn)}</p>
                  {inStockImages(p).length ? (
                    <div className="grid grid-cols-4 gap-2">
                      {inStockImages(p).map(img => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={img.id}
                          src={img.image}
                          alt=""
                          className="w-full aspect-square rounded-lg object-cover border border-border"
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted">{isBn ? "স্টকে থাকা কোনো ছবি নেই" : "No in-stock images"}</p>
                  )}
                </div>
              ))}
            </div>
          )}

          <button
            onClick={handleDownload}
            disabled={selectedIds.size === 0 || downloading}
            className="btn-primary w-full mt-4 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {downloading
              ? (isBn ? "ডাউনলোড হচ্ছে..." : "Downloading...")
              : (isBn ? `ZIP ডাউনলোড করুন (${selectedIds.size})` : `Download ZIP (${selectedIds.size})`)}
          </button>
        </div>
      </div>
    </div>
  );
}
