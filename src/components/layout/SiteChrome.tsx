"use client";

import { usePathname } from "next/navigation";
import Toaster from "@/components/ui/Toaster";
import SupportLauncherButton from "@/components/support/SupportLauncherButton";
import SupportChatWidget from "@/components/support/SupportChatWidget";
import PromoPopupModal from "@/components/home/PromoPopupModal";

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
  const segment = pathname?.split("/")[2];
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
