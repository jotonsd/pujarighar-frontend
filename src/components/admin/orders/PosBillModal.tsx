"use client";

import { toast } from "@/store/toastStore";
import { Product, ProductVariant } from "@/lib/types";
import { localName } from "@/utils/format";
import Cookies from "js-cookie";
import { Download, Loader, Printer, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface CartLine {
  product: Product;
  quantity: number;
  variant?: ProductVariant;
}

interface Props {
  locale: string;
  cart: CartLine[];
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  grandTotal: number;
  onClose: () => void;
}

// A draft bill/quote for whatever's currently in the POS cart — printed to
// show/send a customer BEFORE the order is actually placed (no SalesOrder
// exists yet at this point). Mirrors InvoiceModal's pattern exactly (fetch
// a backend-rendered PDF into an iframe, Print via contentWindow.print())
// rather than a client-side window.print(), since that approach's print-CSS
// scoping produced blank/multi-page output.
export default function PosBillModal({
  locale,
  cart,
  customerName,
  customerPhone,
  customerAddress,
  subtotal,
  discountAmount,
  deliveryCharge,
  grandTotal,
  onClose,
}: Props) {
  const isBn = locale === "bn";
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const buildPayload = () => ({
    customer_name: customerName,
    customer_phone: customerPhone,
    customer_address: customerAddress,
    subtotal,
    discount_amount: discountAmount,
    delivery_charge: deliveryCharge,
    grand_total: grandTotal,
    items: cart.map(line => {
      const price = parseFloat(line.variant ? line.variant.effective_price : line.product.effective_price);
      // Pre-discount base price for this exact line — a variant's own
      // price_override if it has one, else the product's own fallback base
      // price (mirrors ProductVariant.effective_price's / Product.effective_price's
      // own base-price resolution) — so an active product/variant discount
      // shows up on the bill instead of disappearing into a lower unit price.
      const originalPrice = line.variant
        ? parseFloat(line.variant.price_override ?? line.product.unit_price)
        : parseFloat(line.product.original_price ?? line.product.unit_price);
      return {
        name: localName(line.product.name_bn, line.product.name_en, isBn),
        variant_label: line.variant ? localName(line.variant.label_bn, line.variant.label_en, isBn) : "",
        qty: line.quantity,
        unit_price: price,
        original_unit_price: originalPrice,
        line_total: price * line.quantity,
      };
    }),
  });

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const token = Cookies.get("access_token");
        const res = await fetch(`${API_BASE}/api/orders/pos-draft-bill/?lang=${locale}&disposition=inline`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload()),
        });
        if (!res.ok) throw new Error("Failed");
        const blob = await res.blob();
        if (!cancelled) {
          objectUrl = URL.createObjectURL(blob);
          setPdfUrl(objectUrl);
        }
      } catch {
        if (!cancelled) {
          toast.error(isBn ? "বিল লোড ব্যর্থ হয়েছে" : "Failed to load bill");
          onClose();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const token = Cookies.get("access_token");
      const res = await fetch(`${API_BASE}/api/orders/pos-draft-bill/?lang=${locale}&disposition=attachment`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      if (!res.ok) throw new Error("Failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "draft-bill.pdf";
      a.click();
      URL.revokeObjectURL(url);
      toast.success(isBn ? "বিল ডাউনলোড হয়েছে" : "Bill downloaded");
    } catch {
      toast.error(isBn ? "ডাউনলোড ব্যর্থ হয়েছে" : "Download failed");
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => iframeRef.current?.contentWindow?.print();

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 px-4">
      <div className="bg-surface rounded-2xl shadow-2xl w-full max-w-3xl flex flex-col" style={{ height: "90vh" }}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0 gap-3 flex-wrap">
          <h2 className="font-semibold text-body shrink-0">{isBn ? "বিল প্রিভিউ" : "Bill Preview"}</h2>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrint}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-medium text-muted hover:bg-surface-alt transition-colors disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" />
              {isBn ? "প্রিন্ট" : "Print"}
            </button>
            <button
              onClick={handleDownload}
              disabled={downloading || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors disabled:opacity-40"
            >
              {downloading ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {isBn ? "ডাউনলোড" : "Download"}
            </button>
            <button onClick={onClose} className="text-muted hover:text-body ml-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 bg-surface-alt rounded-b-2xl overflow-hidden">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader className="w-8 h-8 animate-spin text-amber-500 dark:text-amber-400" />
            </div>
          ) : pdfUrl ? (
            <iframe ref={iframeRef} src={pdfUrl} className="w-full h-full border-0 rounded-b-2xl" title="Bill Preview" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
