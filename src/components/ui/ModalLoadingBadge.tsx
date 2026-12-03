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
// is the same per-action text each modal already passes — icon on top,
// an indeterminate progress bar, then the label underneath.
export default function ModalLoadingBadge({ show, label }: Props) {
  if (!show) return null;
  return (
    <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 rounded-2xl bg-amber-600 text-white shadow-lg ring-4 ring-surface px-4 py-3 min-w-[92px]">
      <Loader2 className="w-5 h-5 shrink-0 animate-spin" />
      <div className="w-14 h-1 rounded-full bg-white/30 overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-white loading-badge-bar" />
      </div>
      {label && <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>}
      <style jsx>{`
        .loading-badge-bar {
          animation: loading-badge-slide 1.1s ease-in-out infinite;
        }
        @keyframes loading-badge-slide {
          0%   { transform: translateX(-100%); }
          50%  { transform: translateX(50%); }
          100% { transform: translateX(150%); }
        }
      `}</style>
    </div>
  );
}
