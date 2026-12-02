"use client";

import { useGetSiteSettingsQuery } from "@/api/settings/settingsApi";
import { Product, ProductVariant } from "@/lib/types";
import { formatAmount, formatDate, localName } from "@/utils/format";
import { Printer, X } from "lucide-react";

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
// exists yet at this point). Deliberately a separate, much simpler
// client-rendered component from InvoiceModal (which fetches a real PDF
// for an already-created order) — this one has nothing to fetch, it just
// renders the live cart state, and is clearly labelled "not an official
// receipt" so it's never confused with the real post-order invoice.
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
  const { data: siteSettings } = useGetSiteSettingsQuery();

  const companyName = siteSettings ? localName(siteSettings.company_name_bn, siteSettings.company_name_en, isBn) : "";
  const companyAddress = siteSettings ? localName(siteSettings.address_bn, siteSettings.address_en, isBn) : "";

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/50 px-4 print:hidden">
      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body * { visibility: hidden; }
          #pos-bill-print-area, #pos-bill-print-area * { visibility: visible; }
          #pos-bill-print-area { position: absolute; inset: 0; }
        }
      `}</style>

      <div className="bg-surface rounded-2xl shadow-2xl w-full max-w-lg flex flex-col" style={{ maxHeight: "90vh" }}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <h2 className="font-semibold text-body">{isBn ? "বিল প্রিভিউ" : "Bill Preview"}</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              {isBn ? "প্রিন্ট করুন" : "Print"}
            </button>
            <button onClick={onClose} className="text-muted hover:text-body ml-1">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6" id="pos-bill-print-area">
          <div className="text-center mb-4">
            <h1 className="text-lg font-bold text-body">{companyName}</h1>
            {companyAddress && <p className="text-xs text-muted">{companyAddress}</p>}
            {siteSettings?.contact_phone && <p className="text-xs text-muted">{siteSettings.contact_phone}</p>}
          </div>

          <div className="flex items-center justify-between mb-4 pb-3 border-b border-dashed border-border">
            <div>
              <p className="text-sm font-bold text-body">{isBn ? "বিল / কোটেশন" : "Bill / Quotation"}</p>
              <p className="text-[11px] text-muted">{formatDate(new Date().toISOString(), locale)}</p>
            </div>
            <div className="text-right text-xs">
              {customerName && <p className="font-medium text-body">{customerName}</p>}
              {customerPhone && <p className="text-muted">{customerPhone}</p>}
              {customerAddress && <p className="text-muted max-w-[180px]">{customerAddress}</p>}
            </div>
          </div>

          <table className="w-full text-sm mb-4">
            <thead>
              <tr className="border-b border-border text-xs text-muted">
                <th className="text-left py-1.5 font-semibold">{isBn ? "পণ্য" : "Item"}</th>
                <th className="text-center py-1.5 font-semibold w-12">{isBn ? "পরিমাণ" : "Qty"}</th>
                <th className="text-right py-1.5 font-semibold w-20">{isBn ? "দাম" : "Price"}</th>
                <th className="text-right py-1.5 font-semibold w-20">{isBn ? "মোট" : "Total"}</th>
              </tr>
            </thead>
            <tbody>
              {cart.map((line, i) => {
                const price = parseFloat(line.variant ? line.variant.effective_price : line.product.effective_price);
                const name = localName(line.product.name_bn, line.product.name_en, isBn);
                const variantLabel = line.variant ? localName(line.variant.label_bn, line.variant.label_en, isBn) : "";
                return (
                  <tr key={i} className="border-b border-border/50">
                    <td className="py-2 pr-2">
                      <p className="text-body">{name}</p>
                      {variantLabel && <p className="text-[11px] text-muted">{variantLabel}</p>}
                    </td>
                    <td className="text-center py-2">{line.quantity}</td>
                    <td className="text-right py-2">{formatAmount(price, locale, 0)}</td>
                    <td className="text-right py-2 font-medium">{formatAmount(price * line.quantity, locale, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="space-y-1 text-sm ml-auto max-w-[220px]">
            <div className="flex justify-between">
              <span className="text-muted">{isBn ? "সাবটোটাল" : "Subtotal"}</span>
              <span className="text-body">{formatAmount(subtotal, locale, 0)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted">{isBn ? "ছাড়" : "Discount"}</span>
                <span className="text-red-600">-{formatAmount(discountAmount, locale, 0)}</span>
              </div>
            )}
            {deliveryCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-muted">{isBn ? "ডেলিভারি চার্জ" : "Delivery"}</span>
                <span className="text-body">{formatAmount(deliveryCharge, locale, 0)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 mt-1 border-t border-border font-bold text-base">
              <span className="text-body">{isBn ? "সর্বমোট" : "Grand Total"}</span>
              <span className="text-amber-700 dark:text-amber-400">{formatAmount(grandTotal, locale, 0)}</span>
            </div>
          </div>

          <p className="text-[11px] text-muted text-center mt-6">
            {isBn
              ? "এটি একটি খসড়া বিল — এখনো অর্ডার তৈরি হয়নি। এটি কোনো সরকারি/অফিসিয়াল রসিদ নয়।"
              : "This is a draft bill — no order has been placed yet. Not an official receipt."}
          </p>
        </div>
      </div>
    </div>
  );
}
