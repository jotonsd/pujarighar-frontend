"use client";

import { useGetDashboardSummaryQuery, useLazyGetDashboardAiSummaryQuery, DashboardSummary, RecentOrder, TopProduct } from "@/api/dashboard/dashboardApi";
import PageHeader from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatAmount, formatNumber } from "@/utils/format";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { ReactNode, useMemo, useState } from "react";
import {
  CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  TrendingUp, TrendingDown, Minus, ShoppingBag, Wallet, Clock,
  AlertTriangle, Users, Package, Scale, Truck, HandCoins, Landmark, CalendarRange,
  Sparkles, RefreshCw,
} from "lucide-react";

// ─── Date-range filter ─────────────────────────────────────────────────────
type DatePreset =
  | "today" | "yesterday" | "last_7_days" | "first_fortnight" | "second_fortnight"
  | "this_month" | "last_month" | "last_3_months" | "all" | "custom";

const PRESET_ORDER: DatePreset[] = [
  "today", "yesterday", "last_7_days", "first_fortnight", "second_fortnight",
  "this_month", "last_month", "last_3_months", "all", "custom",
];

const PRESET_LABELS: Record<DatePreset, { bn: string; en: string }> = {
  today:             { bn: "আজ",              en: "Today" },
  yesterday:         { bn: "গতকাল",            en: "Yesterday" },
  last_7_days:       { bn: "গত ৭ দিন",         en: "Last 7 Days" },
  first_fortnight:   { bn: "প্রথম পাক্ষিক",     en: "First Fortnight" },
  second_fortnight:  { bn: "দ্বিতীয় পাক্ষিক",   en: "Second Fortnight" },
  this_month:        { bn: "এই মাস",           en: "This Month" },
  last_month:        { bn: "গত মাস",           en: "Last Month" },
  last_3_months:     { bn: "গত ৩ মাস",         en: "Last 3 Months" },
  all:               { bn: "সব",               en: "All" },
  custom:            { bn: "নির্দিষ্ট তারিখ",   en: "Custom Range" },
};

// Earliest date the business could plausibly have data from — used for the
// "All" preset instead of leaving `from` unset, since an unset `from` would
// make the backend fall back to its own "this calendar month" default.
const EPOCH = "2015-01-01";

// Splits an AI summary string on any number — ৳ amounts (e.g. "৳45,000"),
// but just as often a bare count/percentage spelled out in prose instead
// ("১১৭টি পণ্য", "১০০ শতাংশ", "মাইনাস ৯৮৯ টাকা", "৭টি অর্ডার") since the
// model doesn't consistently prefix every figure with ৳ — and renders those
// spans bold + larger. The point of the card is a 10-second read, so the
// numbers that actually matter should jump out from the surrounding prose
// instead of blending in at the same weight/size.
const AMOUNT_PATTERN = /(?:৳\s*)?(?:মাইনাস\s*)?-?[\d০-৯]+(?:,[\d০-৯]+)*(?:[.।][\d০-৯]+)?(?:টি)?/g;
function renderWithBoldAmounts(text: string) {
  const parts = text.split(AMOUNT_PATTERN);
  const amounts = text.match(AMOUNT_PATTERN) ?? [];
  const nodes: ReactNode[] = [];
  parts.forEach((part, i) => {
    nodes.push(part);
    if (amounts[i]) nodes.push(<strong key={i} className="font-bold text-base">{amounts[i]}</strong>);
  });
  return nodes;
}

function fmtISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Resolves a preset to an explicit {from, to} pair in the viewer's local
// calendar — the backend takes explicit dates only, so every preset gets
// turned into one here rather than the server guessing what "this week"
// means for a dropdown value it's never seen.
function resolvePreset(preset: DatePreset, customFrom: string, customTo: string): { from: string; to: string } {
  const now = new Date();
  const todayISO = fmtISO(now);
  switch (preset) {
    case "today":
      return { from: todayISO, to: todayISO };
    case "yesterday": {
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      return { from: fmtISO(y), to: fmtISO(y) };
    }
    case "last_7_days": {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      return { from: fmtISO(start), to: todayISO };
    }
    case "first_fortnight":
      return { from: fmtISO(new Date(now.getFullYear(), now.getMonth(), 1)), to: fmtISO(new Date(now.getFullYear(), now.getMonth(), 15)) };
    case "second_fortnight": {
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      return { from: fmtISO(new Date(now.getFullYear(), now.getMonth(), 16)), to: fmtISO(new Date(now.getFullYear(), now.getMonth(), lastDay)) };
    }
    case "last_month": {
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      const lastMonthStart = new Date(lastMonthEnd.getFullYear(), lastMonthEnd.getMonth(), 1);
      return { from: fmtISO(lastMonthStart), to: fmtISO(lastMonthEnd) };
    }
    case "last_3_months": {
      const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      return { from: fmtISO(start), to: todayISO };
    }
    case "all":
      return { from: EPOCH, to: todayISO };
    case "custom":
      return { from: customFrom || todayISO, to: customTo || todayISO };
    case "this_month":
    default:
      return { from: fmtISO(new Date(now.getFullYear(), now.getMonth(), 1)), to: todayISO };
  }
}

// For the separate Month/Year picker — resolves to that whole calendar
// month regardless of which preset pill was last active.
function resolveMonthYear(month: number, year: number): { from: string; to: string } {
  const lastDay = new Date(year, month, 0).getDate();
  return { from: fmtISO(new Date(year, month - 1, 1)), to: fmtISO(new Date(year, month - 1, lastDay)) };
}

const MONTH_NAMES: { bn: string; en: string }[] = [
  { bn: "জানুয়ারি", en: "January" }, { bn: "ফেব্রুয়ারি", en: "February" }, { bn: "মার্চ", en: "March" },
  { bn: "এপ্রিল", en: "April" }, { bn: "মে", en: "May" }, { bn: "জুন", en: "June" },
  { bn: "জুলাই", en: "July" }, { bn: "আগস্ট", en: "August" }, { bn: "সেপ্টেম্বর", en: "September" },
  { bn: "অক্টোবর", en: "October" }, { bn: "নভেম্বর", en: "November" }, { bn: "ডিসেম্বর", en: "December" },
];

// ─── Stat card definitions ────────────────────────────────────────────────────
// Split into explicit rows (rather than one flat list) since each row now
// has a different card count / grid-cols to match.
const STAT_ROW_1 = [
  { key: "week_orders",    labelKey: "weekOrders",    icon: ShoppingBag,   bg: "bg-blue-600",    iconText: "text-blue-600" },
  { key: "week_revenue",   labelKey: "weekRevenue",   icon: Wallet,        bg: "bg-emerald-700",  iconText: "text-emerald-700", isCurrency: true },
  { key: "pending_orders", labelKey: "pendingOrders", icon: Clock,         bg: "bg-amber-700",    iconText: "text-amber-700" },
] as const;

const STAT_ROW_2 = [
  { key: "this_month_sales_amount", labelKey: "thisMonthSales",  icon: Wallet,      bg: "bg-sky-700",    iconText: "text-sky-700", isCurrency: true },
  { key: "this_month_orders",       labelKey: "thisMonthOrders", icon: ShoppingBag, bg: "bg-indigo-600", iconText: "text-indigo-600" },
  { key: "total_customers",         labelKey: "totalCustomers",  icon: Users,       bg: "bg-purple-600", iconText: "text-purple-600" },
  { key: "total_products",          labelKey: "totalProducts",   icon: Package,     bg: "bg-orange-700", iconText: "text-orange-700" },
] as const;

const STAT_ROW_3 = [
  { key: "total_stock_value",  labelKey: "totalStockValue", icon: Package,       bg: "bg-teal-600",  iconText: "text-teal-600", isCurrency: true },
  { key: "cash_stock_value",   labelKey: "cashStockValue",  icon: Wallet,        bg: "bg-lime-700",   iconText: "text-lime-700", isCurrency: true },
  { key: "credit_stock_value", labelKey: "bakiStockValue",  icon: HandCoins,     bg: "bg-rose-700",   iconText: "text-rose-700", isCurrency: true },
  { key: "low_stock_count",    labelKey: "lowStock",        icon: AlertTriangle, bg: "bg-red-600",    iconText: "text-red-700" },
] as const;

const STATUS_META: Record<string, { label_bn: string; label_en: string; color: string }> = {
  PENDING:    { label_bn: "পেন্ডিং",        label_en: "Pending",    color: "#f59e0b" },
  CONFIRMED:  { label_bn: "নিশ্চিত",         label_en: "Confirmed",  color: "#3b82f6" },
  PACKED:     { label_bn: "প্যাক করা",       label_en: "Packed",     color: "#8b5cf6" },
  ASSIGNED:   { label_bn: "এসাইন্ড",         label_en: "Assigned",   color: "#06b6d4" },
  ON_THE_WAY: { label_bn: "পথে আছে",        label_en: "On the Way", color: "#f97316" },
  DELIVERED:  { label_bn: "ডেলিভারি হয়েছে", label_en: "Delivered",  color: "#22c55e" },
  EXCHANGED:  { label_bn: "বিনিময় হয়েছে",   label_en: "Exchanged",  color: "#14b8a6" },
  RETURNED:   { label_bn: "ফেরত",           label_en: "Returned",   color: "#ef4444" },
  CANCELLED:  { label_bn: "বাতিল",          label_en: "Cancelled",  color: "#6b7280" },
};

const STATUS_BADGE: Record<string, string> = {
  PENDING:    "bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-800",
  CONFIRMED:  "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-800",
  PACKED:     "bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-800",
  ASSIGNED:   "bg-cyan-50 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400 border-cyan-100 dark:border-cyan-800",
  ON_THE_WAY: "bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border-orange-100 dark:border-orange-800",
  DELIVERED:  "bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-100 dark:border-green-800",
  EXCHANGED:  "bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400 border-teal-100 dark:border-teal-800",
  RETURNED:   "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-100 dark:border-red-800",
  CANCELLED:  "bg-surface-alt text-muted border-border",
};

export default function DashboardPage() {
  const t      = useTranslations("admin");
  const locale = useLocale();
  const isBn   = locale === "bn";

  const [preset, setPreset]         = useState<DatePreset>("this_month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo]     = useState("");
  // Separate Month+Year picker for viewing any past month's dashboard —
  // set independently of the preset pills above; picking a month clears
  // whichever pill was active (and vice versa), so exactly one of the two
  // ever decides the active range.
  const thisYear = new Date().getFullYear();
  const [monthYear, setMonthYear] = useState<{ month: number; year: number } | null>(null);
  const range = useMemo(
    () => (monthYear ? resolveMonthYear(monthYear.month, monthYear.year) : resolvePreset(preset, customFrom, customTo)),
    [preset, customFrom, customTo, monthYear],
  );
  const selectPreset = (p: DatePreset) => { setMonthYear(null); setPreset(p); };

  const { data, isLoading } = useGetDashboardSummaryQuery(range);

  const [fetchAiSummary, { data: aiSummary, isFetching: aiLoading, isError: aiError }] = useLazyGetDashboardAiSummaryQuery();
  const handleGenerateAiSummary = () => fetchAiSummary({ ...range, locale });

  if (isLoading) return (
    <div className="space-y-5">
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Skeleton className="lg:col-span-2 h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Skeleton className="lg:col-span-2 h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );

  const year       = new Date().getFullYear();
  const incomeKey  = isBn ? "আয়" : "Income";
  const expenseKey = isBn ? "খরচ" : "Expense";

  const chartData = (data?.monthly_revenue_chart ?? []).map(d => ({
    month: new Date(d.month).toLocaleDateString(isBn ? "bn-BD" : "en-US", { month: "short" }),
    [incomeKey]:  parseFloat(d.revenue),
    [expenseKey]: parseFloat(d.expense || "0"),
  }));

  const now = new Date();
  const thisMonthName = now.toLocaleDateString(isBn ? "bn-BD" : "en-US", { month: "long" });
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthName = lastMonthDate.toLocaleDateString(isBn ? "bn-BD" : "en-US", { month: "long" });
  const processingName = isBn ? "প্রসেসিং" : "Processing";
  const orderComparisonData = (data?.order_comparison_chart ?? []).map(d => ({
    day: d.day,
    [thisMonthName]: d.this_month,
    [`${thisMonthName}__amount`]: d.this_month_amount,
    [lastMonthName]: d.last_month,
    [`${lastMonthName}__amount`]: d.last_month_amount,
    [processingName]: d.this_month_processing,
    [`${processingName}__amount`]: d.this_month_processing_amount,
  }));
  const thisMonthOrderTotal = (data?.order_comparison_chart ?? []).reduce((s, d) => s + d.this_month, 0);
  const lastMonthOrderTotal = (data?.order_comparison_chart ?? []).reduce((s, d) => s + d.last_month, 0);
  const processingOrderTotal = (data?.order_comparison_chart ?? []).reduce((s, d) => s + d.this_month_processing, 0);

  const statusRows = (data?.status_breakdown ?? []).filter(r => r.count > 0);
  const maxCount   = Math.max(...statusRows.map(r => r.count), 1);

  const revPct     = data?.revenue_change_pct ?? null;
  const profitVal  = parseFloat(data?.this_month_profit ?? "0");
  // "This Month ..." card titles below should track whichever preset (or
  // Month/Year pick) is active in the date filter, not stay hardcoded to
  // "this month".
  const periodLabel = monthYear
    ? `${isBn ? MONTH_NAMES[monthYear.month - 1].bn : MONTH_NAMES[monthYear.month - 1].en} ${monthYear.year}`
    : (isBn ? PRESET_LABELS[preset].bn : PRESET_LABELS[preset].en);

  const topRevenue = Math.max(...(data?.top_products ?? []).map(p => parseFloat(p.revenue)), 1);

  const renderStatCard = (card: {
    key: keyof DashboardSummary
    labelKey: string
    icon: typeof ShoppingBag
    bg: string
    iconText: string
    isCurrency?: boolean
  }) => {
    const raw = data?.[card.key];
    const value = card.isCurrency
      ? formatAmount((raw as string | number | undefined) ?? 0, locale, 0)
      : formatNumber(Number(raw ?? 0), locale);
    const isOutOfStock = card.key === "low_stock_count" && (data?.out_of_stock_count ?? 0) > 0;
    const Icon = card.icon;
    return (
      <div key={card.key} className={`${card.bg} rounded-2xl p-4 flex items-start gap-3 shadow-sm hover:shadow-md transition-shadow`}>
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
          <Icon className={`w-5 h-5 ${card.iconText}`} strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold leading-tight text-white">{value}</p>
          <p className="text-xs text-white/80 mt-0.5">{t(card.labelKey)}</p>
          {isOutOfStock && (
            <p className="text-xs text-white mt-0.5 font-semibold">
              +{formatNumber(data!.out_of_stock_count, locale)} {isBn ? "স্টক শেষ" : "out of stock"}
            </p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={isBn ? "ড্যাশবোর্ড" : "Dashboard"}
        description={isBn ? "ব্যবসার সার্বিক অবস্থার সংক্ষিপ্ত চিত্র" : "Overview of your business performance"}
      />

      {/* ── Date-range filter — drives the "This Month ..." stat cards below ── */}
      <div className="flex flex-wrap items-center gap-2 bg-surface rounded-2xl border border-border shadow-sm p-3">
        {PRESET_ORDER.map(p => {
          const active = !monthYear && preset === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => selectPreset(p)}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                active ? "bg-indigo-600 text-white" : "bg-surface-alt text-body hover:bg-surface-alt/70"
              }`}
            >
              {p === "custom" && <CalendarRange className="w-3.5 h-3.5" />}
              {isBn ? PRESET_LABELS[p].bn : PRESET_LABELS[p].en}
            </button>
          );
        })}

        {!monthYear && preset === "custom" && (
          <>
            <input
              type="date"
              value={customFrom}
              onChange={e => setCustomFrom(e.target.value)}
              max={customTo || undefined}
              className="px-3 py-2 rounded-xl border border-border text-sm bg-surface text-body focus:outline-none focus:border-amber-500"
            />
            <span className="text-sm text-muted">{isBn ? "থেকে" : "to"}</span>
            <input
              type="date"
              value={customTo}
              onChange={e => setCustomTo(e.target.value)}
              min={customFrom || undefined}
              className="px-3 py-2 rounded-xl border border-border text-sm bg-surface text-body focus:outline-none focus:border-amber-500"
            />
          </>
        )}

        {/* Month + Year picker — views any specific month's dashboard,
            independent of the preset pills above. */}
        <div className="flex items-center gap-1.5 ms-auto">
          <select
            value={monthYear?.month ?? ""}
            onChange={e => setMonthYear({ month: Number(e.target.value), year: monthYear?.year ?? thisYear })}
            className="px-3 py-2 rounded-xl border border-border text-sm bg-surface text-body focus:outline-none focus:border-amber-500"
          >
            <option value="" disabled>{isBn ? "মাস" : "Month"}</option>
            {MONTH_NAMES.map((m, i) => (
              <option key={i + 1} value={i + 1}>{isBn ? m.bn : m.en}</option>
            ))}
          </select>
          <select
            value={monthYear?.year ?? ""}
            onChange={e => setMonthYear({ month: monthYear?.month ?? new Date().getMonth() + 1, year: Number(e.target.value) })}
            className="px-3 py-2 rounded-xl border border-border text-sm bg-surface text-body focus:outline-none focus:border-amber-500"
          >
            <option value="" disabled>{isBn ? "বছর" : "Year"}</option>
            {Array.from({ length: 6 }, (_, i) => thisYear - i).map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── AI Insights — generated on demand, not auto-loaded (each click
          spends a Gemini call) ──────────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-2xl shadow-sm p-5">
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-white" />
            <h2 className="text-base font-bold text-white">{isBn ? "এআই ইনসাইটস" : "AI Insights"}</h2>
          </div>
          <button
            type="button"
            onClick={handleGenerateAiSummary}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/15 hover:bg-white/25 text-white transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? "animate-spin" : ""}`} />
            {aiSummary
              ? (isBn ? "আবার তৈরি করুন" : "Regenerate")
              : (isBn ? "সামারি তৈরি করুন" : "Generate summary")}
          </button>
        </div>
        {aiError ? (
          <p className="text-sm text-white/80">
            {isBn ? "সামারি তৈরি করা যায়নি। আবার চেষ্টা করুন।" : "Couldn't generate a summary. Please try again."}
          </p>
        ) : aiSummary ? (
          <p className="text-sm text-white/90 leading-relaxed">{renderWithBoldAmounts(aiSummary)}</p>
        ) : (
          <p className="text-sm text-white/70">
            {isBn
              ? `${periodLabel}-এর তথ্যের উপর ভিত্তি করে একটি সংক্ষিপ্ত বিশ্লেষণ পেতে বাটনে ক্লিক করুন।`
              : `Click to get a short, plain-language read on ${periodLabel}'s numbers.`}
          </p>
        )}
      </div>

      {/* ── Stat rows 1-3 ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {STAT_ROW_1.map(renderStatCard)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STAT_ROW_2.map(renderStatCard)}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STAT_ROW_3.map(renderStatCard)}
      </div>

      {/* ── Row 2: Financial health ──────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Cash on hand */}
        <Link
          href={data?.cash_account_id ? `/${locale}/admin/accounting/ledger?account=${data.cash_account_id}` : `/${locale}/admin/accounting/ledger`}
          className="bg-cyan-700 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3"
        >
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <Landmark className="w-5 h-5 text-cyan-700" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{isBn ? "বর্তমান ক্যাশ" : "Cash on Hand"}</p>
            <p className="text-xl font-bold text-white leading-tight">{formatAmount(data?.cash_on_hand ?? "0", locale, 0)}</p>
            <p className="text-xs text-white/70 mt-1">{isBn ? "ক্যাশ বই দেখুন" : "View cash book"}</p>
          </div>
        </Link>

        {/* This month revenue */}
        <div className="bg-teal-700 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <TrendingUp className="w-5 h-5 text-teal-700" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{periodLabel} {isBn ? "আয়" : "Revenue"}</p>
            <p className="text-xl font-bold text-white leading-tight">{formatAmount(data?.this_month_revenue ?? "0", locale, 0)}</p>
            {revPct !== null && (
              <div className="flex items-center gap-1 mt-1 text-xs font-medium text-white/90">
                {revPct > 0 ? <TrendingUp className="w-3 h-3" /> : revPct < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {revPct > 0 ? "+" : ""}{formatNumber(revPct, locale)}% {isBn ? "আগের সমপরিমাণ সময়ের তুলনায়" : "vs previous period"}
              </div>
            )}
          </div>
        </div>

        {/* This month expense */}
        <div className="bg-rose-700 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <TrendingDown className="w-5 h-5 text-rose-700" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{periodLabel} {isBn ? "খরচ" : "Expense"}</p>
            <p className="text-xl font-bold text-white leading-tight">{formatAmount(data?.this_month_expense ?? "0", locale, 0)}</p>
            <Link href={`/${locale}/admin/reports/expenses`} className="text-xs text-white/70 mt-1 hover:underline inline-block">
              {isBn ? "খরচের রিপোর্ট দেখুন" : "View expense report"}
            </Link>
          </div>
        </div>

        {/* This month profit */}
        <div className={`rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3 ${profitVal >= 0 ? "bg-emerald-700" : "bg-red-600"}`}>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <Scale className={`w-5 h-5 ${profitVal >= 0 ? "text-emerald-700" : "text-red-700"}`} strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{periodLabel} {isBn ? "নিট লাভ" : "Net Profit"}</p>
            <p className="text-xl font-bold leading-tight text-white">
              {formatAmount(data?.this_month_profit ?? "0", locale, 0)}
            </p>
            <p className="text-xs text-white/70 mt-1">{isBn ? "আয় − খরচ" : "Revenue − Expenses"}</p>
          </div>
        </div>

        {/* Supplier outstanding */}
        <div className="bg-orange-700 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <Truck className="w-5 h-5 text-orange-700" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{isBn ? "সরবরাহকারী বাকি" : "Supplier Outstanding"}</p>
            <p className="text-xl font-bold text-white leading-tight">{formatAmount(data?.supplier_outstanding ?? "0", locale, 0)}</p>
            <p className="text-xs text-white/70 mt-1">{isBn ? "ক্রেডিট ক্রয়ের বকেয়া" : "Unpaid credit purchases"}</p>
          </div>
        </div>

        {/* Loan + partner outstanding */}
        <div className="bg-red-600 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
            <HandCoins className="w-5 h-5 text-red-700" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-white/80 mb-1">{isBn ? "ঋণ + অংশীদার বাকি" : "Loan + Partner Due"}</p>
            <p className="text-xl font-bold text-white leading-tight">
              {formatAmount(String((parseFloat(data?.loan_outstanding ?? "0") + parseFloat(data?.partner_outstanding ?? "0")).toFixed(2)), locale, 0)}
            </p>
            <div className="flex gap-2 mt-1">
              <span className="text-xs text-white/70">
                {isBn ? "ঋণ:" : "Loan:"} {formatAmount(data?.loan_outstanding ?? "0", locale, 0)}
              </span>
              <span className="text-xs text-white/50">·</span>
              <span className="text-xs text-white/70">
                {isBn ? "অংশীদার:" : "Partner:"} {formatAmount(data?.partner_outstanding ?? "0", locale, 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Row 3: Chart + Status ────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 bg-surface rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h2 className="text-base font-bold text-body">{isBn ? "মাসিক ওভারভিউ" : "Monthly Overview"}</h2>
              <p className="text-xs text-muted mt-0.5">{isBn ? "আয় বনাম খরচ" : "Income vs Expense"}</p>
            </div>
            <span className="text-sm font-semibold text-muted">{year}</span>
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} tickFormatter={v => `৳${(v / 1000).toFixed(0)}k`} width={52} />
                <Tooltip formatter={v => [formatAmount(Number(v ?? 0), locale, 0)]} contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }} />
                <Line type="monotone" dataKey={incomeKey}  stroke="#0f766e" strokeWidth={2.5} dot={{ r: 3, fill: "#0f766e", strokeWidth: 0 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey={expenseKey} stroke="#ef4444" strokeWidth={2.5} strokeDasharray="6 3" dot={{ r: 3, fill: "#ef4444", strokeWidth: 0 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-muted text-sm">{isBn ? "ডেটা নেই" : "No data yet"}</div>
          )}
        </div>

        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h2 className="text-base font-bold text-body mb-4">{isBn ? "অর্ডারের অবস্থা" : "Order Status"}</h2>
          <div className="space-y-4">
            {statusRows.map(row => {
              const meta = STATUS_META[row.status];
              if (!meta) return null;
              const pct = Math.round((row.count / maxCount) * 100);
              return (
                <div key={row.status}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-muted">{isBn ? meta.label_bn : meta.label_en}</span>
                    <span className="text-sm font-bold text-body">{formatNumber(row.count, locale)}</span>
                  </div>
                  <div className="h-2 bg-surface-alt rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: meta.color }} />
                  </div>
                </div>
              );
            })}
            {statusRows.length === 0 && (
              <p className="text-sm text-muted text-center py-8">{isBn ? "কোনো অর্ডার নেই" : "No orders yet"}</p>
            )}
          </div>
        </div>
      </div>

      {/* ── Row 3b: This month vs last month order count ─────────────────── */}
      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <div className="flex items-start justify-between mb-1 flex-wrap gap-2">
          <div>
            <h2 className="text-base font-bold text-body">{isBn ? "এই মাস বনাম গত মাস" : "This Month vs Last Month"}</h2>
            <p className="text-xs text-muted mt-0.5">{isBn ? "দিন অনুযায়ী অর্ডার সংখ্যা" : "Order count by day of month"}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-800">
              <span className="w-2 h-2 rounded-full bg-amber-600" />
              {thisMonthName}: {formatNumber(thisMonthOrderTotal, locale)}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-alt text-muted border border-border">
              <span className="w-2 h-2 rounded-full bg-gray-400" />
              {lastMonthName}: {formatNumber(lastMonthOrderTotal, locale)}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-400 border border-sky-100 dark:border-sky-800">
              <span className="w-2 h-2 rounded-full bg-sky-600" />
              {processingName}: {formatNumber(processingOrderTotal, locale)}
            </span>
          </div>
        </div>
        {orderComparisonData.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={orderComparisonData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
              <Tooltip
                formatter={(v, name, props) => {
                  const amount = (props as { payload?: Record<string, unknown> })?.payload?.[`${name}__amount`];
                  const amountStr = amount !== undefined ? ` (${formatAmount(amount as string, locale, 0)})` : "";
                  return [`${formatNumber(Number(v ?? 0), locale)}${amountStr}`, name];
                }}
                labelFormatter={d => (isBn ? `দিন ${formatNumber(Number(d), locale)}` : `Day ${d}`)}
                contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }} />
              <Line type="monotone" dataKey={lastMonthName} stroke="#9ca3af" strokeWidth={2.5} strokeDasharray="6 3" dot={false} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey={thisMonthName} stroke="#d97706" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey={processingName} stroke="#0284c7" strokeWidth={2.5} strokeDasharray="4 2" dot={false} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-56 flex items-center justify-center text-muted text-sm">{isBn ? "ডেটা নেই" : "No data yet"}</div>
        )}
      </div>

      {/* ── Row 4: Recent orders + Top products ─────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Recent orders */}
        <div className="lg:col-span-2 bg-surface rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-body">{isBn ? "সাম্প্রতিক অর্ডার" : "Recent Orders"}</h2>
            <Link
              href={`/${locale}/admin/orders`}
              className="text-xs font-medium text-amber-700 hover:underline"
            >
              {isBn ? "সব অর্ডার দেখুন" : "View All Orders"}
            </Link>
          </div>
          {(data?.recent_orders ?? []).length === 0 ? (
            <p className="text-sm text-muted text-center py-8">{isBn ? "কোনো অর্ডার নেই" : "No orders yet"}</p>
          ) : (
            <div className="space-y-2">
              {(data?.recent_orders ?? []).map((order: RecentOrder) => {
                const name = isBn ? (order.name_bn || order.name_en) : (order.name_en || order.name_bn);
                const meta = STATUS_META[order.status];
                const badge = STATUS_BADGE[order.status] ?? "bg-surface-alt text-muted border-border";
                const dateStr = new Date(order.created_at).toLocaleDateString(isBn ? "bn-BD" : "en-US", { month: "short", day: "numeric" });
                return (
                  <div key={order.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-body truncate">{order.order_number}</p>
                        <p className="text-xs text-muted truncate">{name} · {dateStr}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-body">{formatAmount(order.grand_total, locale, 0)}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${badge}`}>
                        {isBn ? meta?.label_bn : meta?.label_en}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top products */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h2 className="text-base font-bold text-body mb-4">{isBn ? "শীর্ষ পণ্য (আয়)" : "Top Products"}</h2>
          {(data?.top_products ?? []).length === 0 ? (
            <p className="text-sm text-muted text-center py-8">{isBn ? "কোনো বিক্রয় নেই" : "No sales yet"}</p>
          ) : (
            <div className="space-y-4">
              {(data?.top_products ?? []).map((p: TopProduct, idx: number) => {
                const rev  = parseFloat(p.revenue);
                const pct  = Math.round((rev / topRevenue) * 100);
                const name = isBn ? p.name_bn : p.name_en;
                const rankColors = ["text-amber-500 dark:text-amber-400", "text-muted", "text-orange-400 dark:text-orange-300", "text-muted", "text-muted"];
                return (
                  <div key={p.id}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-xs font-bold w-4 shrink-0 ${rankColors[idx]}`}>#{formatNumber(idx + 1, locale)}</span>
                        <span className="text-sm text-muted truncate">{name}</span>
                      </div>
                      <span className="text-sm font-bold text-body shrink-0 ml-2">{formatAmount(p.revenue, locale, 0)}</span>
                    </div>
                    <div className="h-1.5 bg-surface-alt rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-teal-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
