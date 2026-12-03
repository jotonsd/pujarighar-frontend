"use client";

import { Loader2 } from "lucide-react";

interface Props {
  show: boolean;
  label?: string;
}

// A small floating badge centered on a modal's own top edge, shown only
// while its own submit/save mutation is in flight — the modal's regular
// header X/close button stays exactly where it always is (just disabled),
// so there's one single, consistent place across the whole admin to look
// for "is this modal doing something right now" instead of each modal
// inventing its own spot/style for it. `label` (e.g. "সংরক্ষণ হচ্ছে...")
// is optional — without one this is just a plain spinner badge.
export default function ModalLoadingBadge({ show, label }: Props) {
  if (!show) return null;
  return (
    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full bg-amber-600 text-white shadow-lg ring-4 ring-surface px-3 h-8">
      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
      {label && <span className="text-xs font-medium whitespace-nowrap">{label}</span>}
    </div>
  );
}
