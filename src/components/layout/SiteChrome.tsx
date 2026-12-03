"use client";

import { usePathname } from "next/navigation";
import Toaster from "@/components/ui/Toaster";
import SupportLauncherButton from "@/components/support/SupportLauncherButton";
import SupportChatWidget from "@/components/support/SupportChatWidget";
import PromoPopupModal from "@/components/home/PromoPopupModal";
import { locales } from "@/lib/i18n";

// Staff-facing areas (admin panel, the delivery-person app view) never show
// customer-facing widgets — the promo popup, or Brahman AI's launcher/chat
// widget — only real storefront visitors should see either. The maintenance
// screen is its own case: no popup there either, but it keeps the support
// chat (its own branch below), since a visitor stuck looking at a
// maintenance page is exactly who'd want to reach support.
const STAFF_SEGMENTS = ["admin", "delivery"];
const NO_POPUP_SEGMENTS = [...STAFF_SEGMENTS, "maintenance"];

export default function SiteChrome({
  navbar,
  footer,
  children,
}: {
  navbar: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // middleware.ts's `localePrefix: 'as-needed'` means the default locale
  // (bn) is served unprefixed (/admin/...) while others keep their prefix
  // (/en/admin/...) — so the real route segment isn't at a fixed index,
  // it's whatever comes right after an optional leading locale segment.
  const pathParts = pathname?.split("/").filter(Boolean) ?? [];
  const segment = locales.includes(pathParts[0] as (typeof locales)[number]) ? pathParts[1] : pathParts[0];
  const isMaintenance = segment === "maintenance";
  const showPopup = !NO_POPUP_SEGMENTS.includes(segment ?? "");
  const showCustomerWidgets = !STAFF_SEGMENTS.includes(segment ?? "");

  if (isMaintenance) {
    return (
      <>
        {children}
        <Toaster />
        <SupportLauncherButton />
        <SupportChatWidget />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {showPopup && <PromoPopupModal />}
      {navbar}
      <main className="flex-1">{children}</main>
      {footer}
      <Toaster />
      {showCustomerWidgets && (
        <>
          <SupportLauncherButton />
          <SupportChatWidget />
        </>
      )}
    </div>
  );
}
