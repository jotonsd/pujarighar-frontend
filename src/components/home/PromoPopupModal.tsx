"use client";

import { useGetActivePromoPopupQuery } from "@/api/promoPopups/promoPopupsApi";
import { useLocale } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

const SEEN_KEY_PREFIX = "promo_popup_seen_";

// Local calendar date (not UTC) — "today" should match the visitor's own
// day boundary, not a server/UTC one.
function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Popup-eligibility delay — a real PageSpeed Insights run showed this
// modal's own image getting crowned the page's Largest Contentful Paint
// element (LCP tracks the largest thing painted before the first user
// interaction, which an instant popup beats every real above-the-fold
// product/hero image to). Holding off both the query AND the open-check
// until after the page has had a moment to paint its real content pushes
// a popup out of LCP contention entirely for anyone who scrolls/taps in
// the meantime — which is also just less jarring than an interstitial
// slamming shut over the page before a visitor has seen anything.
const POPUP_DELAY_MS = 2000;

export default function PromoPopupModal() {
  const locale = useLocale();
  const isBn = locale === "bn";
  const [delayElapsed, setDelayElapsed] = useState(false);
  const { data: popup } = useGetActivePromoPopupQuery(undefined, { skip: !delayElapsed });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDelayElapsed(true), POPUP_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Shown on every page, once per popup per calendar day — closing it
  // suppresses it for the rest of today, but it comes back tomorrow (and
  // immediately for a NEW popup the admin creates, since the key is scoped
  // to that popup's own id). Tracked client-side only (localStorage), no
  // server round-trip needed.
  useEffect(() => {
    if (!popup) return;
    try {
      if (localStorage.getItem(SEEN_KEY_PREFIX + popup.id) !== todayKey()) {
        setOpen(true);
      }
    } catch {
      // localStorage unavailable (private mode / blocked) — just show it,
      // worst case it reappears next visit instead of breaking the popup.
      setOpen(true);
    }
  }, [popup]);

  const handleClose = () => {
    setOpen(false);
    if (popup) {
      try {
        localStorage.setItem(SEEN_KEY_PREFIX + popup.id, todayKey());
      } catch {
        // Ignore — nothing to persist, popup just shows again next visit.
      }
    }
  };

  if (!open || !popup || !popup.image) return null;

  const image = (
    // No `priority` here — a popup overlay is never the page's actual LCP
    // content, but `priority` tells Next.js to preload it and gives it a
    // high fetch priority, which was making it compete for bandwidth with
    // the real above-the-fold content on every single page load.
    <Image
      src={popup.image}
      alt={isBn ? "প্রোমোশন" : "Promotion"}
      width={popup.image_width || 800}
      height={popup.image_height || 800}
      // Without `sizes`, Next.js treats this as a fixed-width image and
      // serves a near-original-resolution file sized off the intrinsic
      // width/height props — regardless of how small it's actually
      // rendered (the modal caps out at max-w-2xl/672px). This was costing
      // ~89 KiB on this one image alone per a real PageSpeed Insights run.
      sizes="(max-width: 672px) 100vw, 672px"
      className="w-full h-auto rounded-2xl"
    />
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label={isBn ? "বন্ধ করুন" : "Close"}
          className="absolute -top-3 -right-3 z-10 w-9 h-9 rounded-full bg-white text-gray-800 shadow-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
        {popup.link ? (
          <Link href={popup.link} onClick={handleClose}>
            {image}
          </Link>
        ) : (
          image
        )}
      </div>
    </div>
  );
}
