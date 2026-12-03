"use client";

import { CalendarRange, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface Props {
  isBn: boolean;
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  maxTo?: string;
  size?: "sm" | "md";
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysInMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}
function firstDayOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1).getDay();
}

const MONTH_NAMES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTH_NAMES_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const DAY_NAMES_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_NAMES_BN = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহ", "শুক্র", "শনি"];

// A single-popover, dual-month range picker — click a start day then an end
// day, with the days between visually highlighted — replacing the earlier
// two-separate-date-popovers version per explicit request to match a native
// OS-style range calendar's look, just in the app's own amber theme instead
// of the browser/OS's default styling a native <input type="date"> can
// never be restyled out of.
export default function CustomDateRangeInputs({ isBn, from, to, onFromChange, onToChange, maxTo, size = "md" }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoverDate, setHoverDate] = useState<string | null>(null);
  const [leftMonth, setLeftMonth] = useState(() => {
    const d = from ? new Date(from) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number; openUpward: boolean } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const rightMonth = new Date(leftMonth.getFullYear(), leftMonth.getMonth() + 1, 1);
  const monthNames = isBn ? MONTH_NAMES_BN : MONTH_NAMES_EN;
  const dayNames = isBn ? DAY_NAMES_BN : DAY_NAMES_EN;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current && !containerRef.current.contains(event.target as Node) &&
        dropdownRef.current && !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const updatePosition = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const dropdownHeight = 340;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < dropdownHeight + 8 && rect.top > dropdownHeight;
      requestAnimationFrame(() => {
        setDropdownPosition({ top: openUpward ? rect.top - dropdownHeight - 4 : rect.bottom + 4, left: rect.left, openUpward });
      });
    };
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  const handleDayClick = (dateStr: string) => {
    if (maxTo && dateStr > maxTo) return;
    if (!from || (from && to)) {
      // Starting a fresh range — either nothing picked yet, or a complete
      // range was already picked and this click should restart it.
      onFromChange(dateStr);
      onToChange("");
    } else if (dateStr < from) {
      // Clicked before the current start — treat as the new start rather
      // than silently swapping, which is less surprising to click through.
      onFromChange(dateStr);
      onToChange("");
    } else {
      onToChange(dateStr);
      setIsOpen(false);
    }
  };

  const renderMonth = (monthDate: Date, isRight: boolean) => {
    const totalDays = daysInMonth(monthDate);
    const firstDay = firstDayOfMonth(monthDate);
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(<div key={`empty-${i}`} className="h-9" />);
    for (let day = 1; day <= totalDays; day++) {
      const dateObj = new Date(monthDate.getFullYear(), monthDate.getMonth(), day);
      const dateStr = toISO(dateObj);
      const isStart = dateStr === from;
      const isEnd = dateStr === to;
      // Before an end date is picked yet, preview the range up to whatever
      // day the cursor is currently hovering, so the connecting bar shows
      // up live instead of only appearing after the second click.
      const previewEnd = to || (from && !to ? hoverDate : null);
      const inRange = !!from && !!previewEnd && dateStr > from && dateStr < previewEnd;
      const disabled = !!maxTo && dateStr > maxTo;
      cells.push(
        <button
          key={day}
          type="button"
          disabled={disabled}
          onClick={() => handleDayClick(dateStr)}
          onMouseEnter={() => setHoverDate(dateStr)}
          className={`h-9 text-sm font-semibold transition-colors relative
            ${disabled ? "text-muted cursor-not-allowed" : "cursor-pointer"}
            ${isStart || isEnd ? "bg-amber-600 text-white rounded-full z-10" : ""}
            ${inRange && !isStart && !isEnd ? "bg-amber-100 dark:bg-amber-900/30" : ""}
            ${!isStart && !isEnd && !inRange && !disabled ? "text-muted hover:bg-surface-alt rounded-full" : ""}
          `}
        >
          {day}
        </button>,
      );
    }
    return (
      <div className="flex-1">
        <div className="flex items-center justify-between mb-3">
          {!isRight && (
            <button type="button" onClick={() => setLeftMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))} className="p-1 hover:bg-surface-alt rounded-lg transition-colors">
              <ChevronLeft className="w-4 h-4 text-muted" />
            </button>
          )}
          <span className={`text-sm font-bold text-body ${!isRight ? "flex-1 text-center" : "flex-1 text-center"}`}>
            {monthNames[monthDate.getMonth()]} {monthDate.getFullYear()}
          </span>
          {isRight && (
            <button type="button" onClick={() => setLeftMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))} className="p-1 hover:bg-surface-alt rounded-lg transition-colors">
              <ChevronRight className="w-4 h-4 text-muted" />
            </button>
          )}
          {!isRight && <div className="w-6" />}
          {isRight && <div className="w-6" />}
        </div>
        <div className="grid grid-cols-7 gap-0.5 mb-1">
          {dayNames.map(d => (
            <div key={d} className="text-center text-[10px] font-semibold text-muted h-6 flex items-center justify-center">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5" onMouseLeave={() => setHoverDate(null)}>{cells}</div>
      </div>
    );
  };

  const fmt = (s: string) => {
    if (!s) return "";
    const [y, m, d] = s.split("-");
    return `${d}-${m}-${y}`;
  };
  const display = from || to
    ? `${fmt(from) || "…"} — ${fmt(to) || "…"}`
    : (isBn ? "তারিখের সীমা নির্বাচন করুন" : "Select date range");

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(o => !o)}
        className={`flex items-center gap-2 border border-border rounded-lg bg-surface text-body hover:border-amber-400 transition-colors whitespace-nowrap ${
          size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"
        }`}
      >
        <CalendarRange className={size === "sm" ? "w-3 h-3 text-muted" : "w-4 h-4 text-muted"} />
        {display}
      </button>

      {isOpen && dropdownPosition && createPortal(
        <div
          ref={dropdownRef}
          className="fixed bg-surface rounded-xl shadow-2xl border border-border z-[1002] p-4"
          style={{ top: `${dropdownPosition.top}px`, left: `${dropdownPosition.left}px`, width: "560px", maxWidth: "95vw" }}
        >
          <div className="flex gap-4 divide-x divide-border">
            {renderMonth(leftMonth, false)}
            <div className="pl-4 flex-1">{renderMonth(rightMonth, true)}</div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
