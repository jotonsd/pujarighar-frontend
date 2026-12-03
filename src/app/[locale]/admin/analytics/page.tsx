"use client";

import {
  PagespeedCategory,
  HomeSnapshotMetricKey,
  useDisconnectGoogleMutation,
  useGetGooglePropertiesQuery,
  useGetGoogleStatusQuery,
  useGetHomeSnapshotQuery,
  useGetPagespeedSeoQuery,
  useGetRealtimeMetricsQuery,
  useGetAiCitationCheckQuery,
  useRefreshAiCitationCheckMutation,
  useGetSalesMetricsQuery,
  useGetSeoMetricsQuery,
  useGetTrafficMetricsQuery,
  useLazyGetGoogleConnectUrlQuery,
  useRefreshPagespeedSeoMutation,
  useSelectGooglePropertyMutation,
} from "@/api/analytics/analyticsApi";
import {
  useGetCodVsPrepaidReportQuery,
  useGetCourierFulfillmentReportQuery,
  useGetPaymentGatewayFailureReportQuery,
  useGetPromoMarginReportQuery,
  useGetRepeatPurchaseReportQuery,
  useGetStockoutFrequencyReportQuery,
} from "@/api/reports/reportsApi";
import PageHeader from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { FloatingSelect } from "@/components/ui/forms";
import CustomDateRangeInputs from "@/components/ui/CustomDateRangeInputs";
import { toast } from "@/store/toastStore";
import { formatAmount, formatNumber } from "@/utils/format";
import {
  BarChart3, CalendarRange, CheckCircle2, ClipboardList, Eye, Globe2, LinkIcon, ListOrdered, LucideIcon, Monitor,
  MousePointerClick, Percent, Radio, Receipt, RefreshCw, Search, ShoppingCart, Smartphone,
  TrendingUp, Unplug, UserCheck, UserPlus, Users, Wallet,
} from "lucide-react";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { useLocale } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────────────────────
function todayIso() { return new Date().toISOString().slice(0, 10); }
function daysAgoIso(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
function fmtDate(iso: string, isBn: boolean) {
  return new Date(iso).toLocaleDateString(isBn ? "bn-BD" : "en-US", { month: "short", day: "numeric" });
}

// ─── Small building blocks ──────────────────────────────────────────────────
const TONE_STYLES: Record<string, { bg: string; iconText: string }> = {
  blue:   { bg: "bg-blue-600",    iconText: "text-blue-600" },
  teal:   { bg: "bg-teal-700",    iconText: "text-teal-700" },
  amber:  { bg: "bg-amber-700",   iconText: "text-amber-700" },
  violet: { bg: "bg-violet-600",  iconText: "text-violet-600" },
  orange: { bg: "bg-orange-700",  iconText: "text-orange-700" },
  red:    { bg: "bg-red-600",     iconText: "text-red-700" },
  gray:   { bg: "bg-gray-600",    iconText: "text-gray-600" },
};

function StatTile({ label, value, tone = "gray", icon: Icon }: { label: string; value: string; tone?: string; icon?: LucideIcon }) {
  const s = TONE_STYLES[tone] ?? TONE_STYLES.gray;
  return (
    <div className={`${s.bg} rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3`}>
      {Icon && (
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-white shadow-sm">
          <Icon className={`w-5 h-5 ${s.iconText}`} strokeWidth={2} />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs text-white/80 mb-1">{label}</p>
        <p className="text-xl font-bold leading-tight text-white">{value}</p>
      </div>
    </div>
  );
}

function RankedBars({ rows, max, colorClass = "bg-blue-500" }: { rows: { label: string; value: number; sub?: string }[]; max: number; colorClass?: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="space-y-3">
      {rows.map((row, idx) => {
        const pct = Math.round((row.value / max) * 100);
        return (
          <div key={idx}>
            <div className="flex items-center justify-between mb-1 gap-2">
              <span className="text-sm text-muted truncate">{row.label}</span>
              <span className="text-sm font-bold text-body shrink-0">{formatNumber(row.value, "en")}{row.sub ? ` · ${row.sub}` : ""}</span>
            </div>
            <div className="h-1.5 bg-surface-alt rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EmptyNote({ text }: { text: string }) {
  return <p className="text-sm text-muted text-center py-6">{text}</p>;
}

// ─── Skeleton building blocks (mirror each tab's real layout, not a flat block) ─
function StatTilesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} className="h-[76px] rounded-2xl" />)}
    </div>
  );
}

function ChartCardSkeleton({ heightClass = "h-48" }: { heightClass?: string }) {
  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <Skeleton className="h-4 w-32 mb-3" />
      <Skeleton className={`${heightClass} rounded-xl`} />
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <div className="flex items-center justify-between mb-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-20" />
          </div>
          <StatTilesSkeleton />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
            <Skeleton className="h-44 rounded-xl" />
            <Skeleton className="h-44 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

function TrafficSkeleton() {
  return (
    <div className="space-y-4">
      <StatTilesSkeleton />
      <ChartCardSkeleton heightClass="h-60" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCardSkeleton heightClass="h-48" />
        <ChartCardSkeleton heightClass="h-48" />
      </div>
    </div>
  );
}

function SeoSkeleton() {
  return (
    <div className="space-y-4">
      <StatTilesSkeleton />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCardSkeleton heightClass="h-44" />
        <ChartCardSkeleton heightClass="h-44" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCardSkeleton heightClass="h-40" />
        <ChartCardSkeleton heightClass="h-40" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <ChartCardSkeleton heightClass="h-24" />
        <ChartCardSkeleton heightClass="h-24" />
      </div>
    </div>
  );
}

function SalesSkeleton() {
  return (
    <div className="space-y-4">
      <StatTilesSkeleton />
      <ChartCardSkeleton heightClass="h-32" />
      <ChartCardSkeleton heightClass="h-48" />
    </div>
  );
}

// ─── Live Now card (GA4 Realtime API — last ~30 min, polled every 15s) ──────
function LiveNowCard({ isBn }: { isBn: boolean }) {
  const { data, isLoading, isFetching } = useGetRealtimeMetricsQuery(undefined, {
    pollingInterval: 15000,
  });

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-body flex items-center gap-2">
          <span className="relative flex w-2.5 h-2.5">
            <span className={`absolute inline-flex h-full w-full rounded-full bg-red-500 ${isFetching ? "animate-ping" : ""} opacity-75`} />
            <span className="relative inline-flex w-2.5 h-2.5 rounded-full bg-red-500" />
          </span>
          <Radio className="w-4 h-4 text-red-600" /> {isBn ? "লাইভ এখন" : "Live Now"}
        </h3>
        <span className="text-xs text-muted">{isBn ? "প্রতি ১৫ সেকেন্ডে রিফ্রেশ হয়" : "Refreshes every 15s"}</span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Skeleton className="h-[130px] rounded-xl" />
          <Skeleton className="h-[130px] rounded-xl" />
          <Skeleton className="h-[130px] rounded-xl" />
        </div>
      ) : !data ? (
        <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div>
            <p className="text-xs text-muted mb-1">{isBn ? "এই মুহূর্তে সক্রিয় ইউজার" : "Active Users Right Now"}</p>
            <p className="text-2xl font-bold leading-tight text-body mb-1">{formatNumber(data.active_users, "en")}</p>
            <p className="text-[11px] text-muted mb-1">{isBn ? "মিনিট অনুযায়ী সক্রিয় ইউজার" : "Active users per minute"}</p>
            <ResponsiveContainer width="100%" height={90}>
              <LineChart data={data.active_users_per_minute} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <Tooltip
                  contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
                  labelFormatter={(_, payload) => {
                    const m = payload?.[0]?.payload?.minutes_ago;
                    return m === 0 ? (isBn ? "এখন" : "now") : (isBn ? `${m} মিনিট আগে` : `${m} min ago`);
                  }}
                  formatter={(value) => [formatNumber(Number(value), "en"), isBn ? "ইউজার" : "users"]}
                />
                <Line type="monotone" dataKey="active_users" stroke="#ef4444" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted mb-2">{isBn ? "সক্রিয় পেজ" : "Active Pages"}</p>
            {data.top_active_pages.length > 0 ? (
              <div className="space-y-1.5">
                {data.top_active_pages.slice(0, 5).map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-xs gap-2">
                    <span className="truncate text-muted">{p.page}</span>
                    <span className="font-semibold text-body shrink-0">{formatNumber(p.active_users, "en")}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-muted">{isBn ? "কোনো সক্রিয় পেজ নেই" : "No active pages"}</p>}
          </div>

          <div>
            <p className="text-xs font-semibold text-muted mb-2">{isBn ? "সাম্প্রতিক ইভেন্ট (৩০ মিনিট)" : "Recent Events (30 min)"}</p>
            {data.recent_events.length > 0 ? (
              <div className="space-y-1.5">
                {data.recent_events.slice(0, 5).map((e, i) => (
                  <div key={i} className="flex items-center justify-between text-xs gap-2">
                    <span className="truncate text-muted">{e.event}</span>
                    <span className="font-semibold text-body shrink-0">{formatNumber(e.count, "en")}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-muted">{isBn ? "কোনো ইভেন্ট নেই" : "No events"}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Home snapshot (GA4's own "Home" overview — this period vs. the
// immediately-preceding period of equal length; NOT realtime) ──────────────
function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return formatNumber(value, "en");
}

type HomeSnapshotPeriod = "7d" | "15d" | "month" | "custom";

function homeSnapshotRange(period: HomeSnapshotPeriod, customFrom: string, customTo: string): { from: string; to: string } {
  const to = todayIso();
  if (period === "7d") return { from: daysAgoIso(6), to };
  if (period === "15d") return { from: daysAgoIso(14), to };
  if (period === "custom") return { from: customFrom || daysAgoIso(6), to: customTo || to };
  // "This month" — calendar month to date.
  const firstOfMonth = new Date();
  firstOfMonth.setDate(1);
  return { from: firstOfMonth.toISOString().slice(0, 10), to };
}

// Independent of the page's own From/To pickers — this card mirrors GA4's
// own Home overview, which always has its own separate period selector.
function HomeSnapshotCard({ isBn }: { isBn: boolean }) {
  const [period, setPeriod] = useState<HomeSnapshotPeriod>("7d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const { from, to } = homeSnapshotRange(period, customFrom, customTo);
  const { data, isLoading } = useGetHomeSnapshotQuery({ from, to });
  const [metric, setMetric] = useState<HomeSnapshotMetricKey>("active_users");

  const PERIODS: { key: HomeSnapshotPeriod; label_bn: string; label_en: string }[] = [
    { key: "7d", label_bn: "৭ দিন", label_en: "7 days" },
    { key: "15d", label_bn: "১৫ দিন", label_en: "15 days" },
    { key: "month", label_bn: "এই মাস", label_en: "This month" },
    { key: "custom", label_bn: "নির্দিষ্ট তারিখ", label_en: "Custom" },
  ];

  const METRICS: { key: HomeSnapshotMetricKey; label_bn: string; label_en: string }[] = [
    { key: "active_users", label_bn: "অ্যাক্টিভ ইউজার", label_en: "Active users" },
    { key: "views", label_bn: "ভিউ", label_en: "Views" },
    { key: "key_events", label_bn: "কী ইভেন্ট", label_en: "Key events" },
    { key: "event_count", label_bn: "ইভেন্ট সংখ্যা", label_en: "Event count" },
  ];

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <h3 className="text-sm font-bold text-body">{isBn ? "ওভারভিউ (এই মেয়াদ বনাম আগের মেয়াদ)" : "Overview (this period vs. previous)"}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 bg-surface-alt rounded-lg p-1">
            {PERIODS.map(p => (
              <button
                key={p.key}
                onClick={() => setPeriod(p.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap ${
                  period === p.key ? "bg-surface shadow-sm text-amber-700 dark:text-amber-400" : "text-muted hover:text-body"
                }`}
              >
                {p.key === "custom" && <CalendarRange className="w-3 h-3" />}
                {isBn ? p.label_bn : p.label_en}
              </button>
            ))}
          </div>
          {period === "custom" && (
            <CustomDateRangeInputs
              isBn={isBn}
              from={customFrom}
              to={customTo}
              onFromChange={setCustomFrom}
              onToChange={setCustomTo}
              maxTo={todayIso()}
              size="sm"
            />
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-52 rounded-xl" />
      ) : !data ? (
        <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {METRICS.map(m => {
              const stat = data.metrics[m.key];
              const isSelected = metric === m.key;
              const isUp = (stat.change_pct ?? 0) > 0;
              const isDown = (stat.change_pct ?? 0) < 0;
              return (
                <button
                  key={m.key}
                  onClick={() => setMetric(m.key)}
                  className={`text-left p-3 rounded-xl border transition-colors ${
                    isSelected ? "border-amber-500 bg-amber-50 dark:bg-amber-900/20" : "border-border hover:bg-surface-alt"
                  }`}
                >
                  <p className={`text-xs mb-1 ${isSelected ? "text-amber-700 dark:text-amber-400 font-semibold" : "text-muted"}`}>
                    {isBn ? m.label_bn : m.label_en}
                  </p>
                  <p className="text-xl font-bold text-body">{formatCompact(stat.value)}</p>
                  <p className={`text-xs font-medium ${isUp ? "text-green-600" : isDown ? "text-red-600" : "text-muted"}`}>
                    {stat.change_pct === null ? "-" : `${isUp ? "↑" : isDown ? "↓" : "—"} ${Math.abs(stat.change_pct)}%`}
                  </p>
                </button>
              );
            })}
          </div>

          <ResponsiveContainer width="100%" height={200}>
            <LineChart
              data={data.daily.map((d, i) => ({
                day: d.day,
                curDate: d.date,
                prevDate: data.daily_previous[i]?.date,
                current: d[metric],
                previous: data.daily_previous[i]?.[metric] ?? null,
              }))}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={36} />
              <Tooltip
                contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as { curDate: string; prevDate?: string; current: number; previous: number | null };
                  const fmtFull = (iso: string) => new Date(iso).toLocaleDateString(isBn ? "bn-BD" : "en-US", { weekday: "short", day: "numeric", month: "short" });
                  const change = row.previous ? Math.round(((row.current - row.previous) / row.previous) * 1000) / 10 : null;
                  const metricLabel = METRICS.find(m => m.key === metric);
                  return (
                    <div className="bg-surface rounded-lg border border-border shadow-sm p-3 text-xs">
                      <p className="font-semibold text-body mb-1.5">
                        {fmtFull(row.curDate)}{row.prevDate ? ` ${isBn ? "বনাম" : "vs"} ${fmtFull(row.prevDate)}` : ""}
                      </p>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted">{metricLabel ? (isBn ? metricLabel.label_bn : metricLabel.label_en) : ""}</span>
                        <span className="font-bold text-body">{formatCompact(row.current)}</span>
                        {change !== null && (
                          <span className={`font-medium ${change > 0 ? "text-green-600" : change < 0 ? "text-red-600" : "text-muted"}`}>
                            {change > 0 ? "↑" : change < 0 ? "↓" : "—"} {Math.abs(change)}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }}
              />
              <Line type="monotone" dataKey="current" name={isBn ? "এই মেয়াদ" : "This period"} stroke="#2a78d6" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="previous" name={isBn ? "আগের মেয়াদ" : "Previous period"} stroke="#93c5fd" strokeDasharray="6 4" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
          <div className="flex items-center justify-center gap-5 mt-2">
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <svg width="20" height="8" className="shrink-0">
                <line x1="0" y1="4" x2="20" y2="4" stroke="#2a78d6" strokeWidth={2.5} />
              </svg>
              {isBn ? "এই মেয়াদ" : "This period"}
            </span>
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <svg width="20" height="8" className="shrink-0">
                <line x1="0" y1="4" x2="20" y2="4" stroke="#93c5fd" strokeWidth={2} strokeDasharray="6 4" />
              </svg>
              {isBn ? "আগের মেয়াদ" : "Previous period"}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Overview tab ────────────────────────────────────────────────────────────
// Combines the headline numbers from GA4 (Analytics) and Search Console (SEO),
// plus Sales — a single at-a-glance view before drilling into a specific tab.
function OverviewTab({ from, to, isBn, onJump }: { from: string; to: string; isBn: boolean; onJump: (tab: TabId) => void }) {
  const { data: traffic, isLoading: trafficLoading } = useGetTrafficMetricsQuery({ from, to });
  const { data: seo, isLoading: seoLoading } = useGetSeoMetricsQuery({ from, to });
  const { data: sales, isLoading: salesLoading } = useGetSalesMetricsQuery({ from, to });

  if (trafficLoading || seoLoading || salesLoading) return <OverviewSkeleton />;

  const sessionsTrend = (traffic?.daily ?? []).map(d => ({ date: fmtDate(d.date, isBn), [isBn ? "সেশন" : "Sessions"]: d.sessions, [isBn ? "ইউজার" : "Users"]: d.total_users }));
  const clicksTrend = (seo?.daily ?? []).map(d => ({ date: fmtDate(d.date, isBn), [isBn ? "ক্লিক" : "Clicks"]: d.clicks, [isBn ? "ইমপ্রেশন" : "Impressions"]: d.impressions }));
  const funnelData = sales ? [
    { stage: isBn ? "কার্টে যোগ" : "Add to Cart", value: sales.add_to_cart_count, fill: "#bfdbfe" },
    { stage: isBn ? "চেকআউট" : "Checkout", value: sales.checkout_starts, fill: "#60a5fa" },
    { stage: isBn ? "ক্রয়" : "Purchase", value: sales.purchases, fill: "#2563eb" },
  ] : [];
  const maxSourceSessions = Math.max(...(traffic?.top_traffic_sources.map(s => s.sessions) ?? [0]), 1);
  const maxQueryClicks = Math.max(...(seo?.top_queries.map(q => q.clicks) ?? [0]), 1);
  const maxProductRevenue = Math.max(...(sales?.top_selling_products.map(p => p.revenue) ?? [0]), 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HomeSnapshotCard isBn={isBn} />
        <LiveNowCard isBn={isBn} />
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-body flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-blue-600" /> {isBn ? "অ্যানালিটিক্স (গুগল অ্যানালিটিক্স)" : "Analytics (Google Analytics)"}
          </h3>
          <button onClick={() => onJump("traffic")} className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline">
            {isBn ? "বিস্তারিত দেখুন →" : "View details →"}
          </button>
        </div>
        {traffic ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatTile label={isBn ? "মোট সেশন" : "Sessions"} value={formatNumber(traffic.sessions_total, "en")} tone="blue" icon={MousePointerClick} />
              <StatTile label={isBn ? "মোট ইউজার" : "Total Users"} value={formatNumber(traffic.users_total, "en")} tone="teal" icon={Users} />
              <StatTile label={isBn ? "নতুন ইউজার" : "New Users"} value={formatNumber(traffic.new_users_total, "en")} tone="violet" icon={UserPlus} />
              <StatTile label={isBn ? "ফিরে আসা ইউজার" : "Returning Users"} value={formatNumber(traffic.returning_users_total, "en")} tone="orange" icon={UserCheck} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted mb-1">{isBn ? "সেশন ও ইউজার প্রবণতা" : "Sessions & Users Trend"}</p>
                {sessionsTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={sessionsTrend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={32} />
                      <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line type="monotone" dataKey={isBn ? "সেশন" : "Sessions"} stroke="#2a78d6" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey={isBn ? "ইউজার" : "Users"} stroke="#1baf7a" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
              <div>
                <p className="text-xs text-muted mb-2">{isBn ? "শীর্ষ ট্রাফিক সোর্স" : "Top Traffic Sources"}</p>
                {traffic.top_traffic_sources.length > 0
                  ? <RankedBars rows={traffic.top_traffic_sources.map(s => ({ label: s.source, value: s.sessions }))} max={maxSourceSessions} />
                  : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
            </div>
          </div>
        ) : <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />}
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-body flex items-center gap-2">
            <Search className="w-4 h-4 text-teal-700" /> {isBn ? "এসইও (সার্চ কনসোল)" : "SEO (Search Console)"}
          </h3>
          <button onClick={() => onJump("seo")} className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline">
            {isBn ? "বিস্তারিত দেখুন →" : "View details →"}
          </button>
        </div>
        {seo ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatTile label={isBn ? "ক্লিক" : "Clicks"} value={formatNumber(seo.clicks_total, "en")} tone="blue" icon={MousePointerClick} />
              <StatTile label={isBn ? "ইমপ্রেশন" : "Impressions"} value={formatNumber(seo.impressions_total, "en")} tone="teal" icon={Eye} />
              <StatTile label="CTR" value={`${seo.ctr_total}%`} tone="violet" icon={Percent} />
              <StatTile label={isBn ? "গড় পজিশন" : "Avg Position"} value={`${seo.avg_position}`} tone="orange" icon={ListOrdered} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted mb-1">{isBn ? "ক্লিক ও ইমপ্রেশন প্রবণতা" : "Clicks & Impressions Trend"}</p>
                {clicksTrend.length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={clicksTrend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={32} />
                      <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line type="monotone" dataKey={isBn ? "ক্লিক" : "Clicks"} stroke="#1baf7a" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey={isBn ? "ইমপ্রেশন" : "Impressions"} stroke="#4a3aa7" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
              <div>
                <p className="text-xs text-muted mb-2">{isBn ? "শীর্ষ সার্চ কোয়েরি" : "Top Search Queries"}</p>
                {seo.top_queries.length > 0
                  ? <RankedBars rows={seo.top_queries.slice(0, 5).map(q => ({ label: q.query, value: q.clicks, sub: `#${q.position}` }))} max={maxQueryClicks} colorClass="bg-teal-600" />
                  : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
            </div>
          </div>
        ) : <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />}
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-body flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-700" /> {isBn ? "বিক্রয়" : "Sales"}
          </h3>
          <button onClick={() => onJump("sales")} className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline">
            {isBn ? "বিস্তারিত দেখুন →" : "View details →"}
          </button>
        </div>
        {sales ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatTile label={isBn ? "আয়" : "Revenue"} value={formatAmount(sales.revenue, "en", 0)} tone="teal" icon={Wallet} />
              <StatTile label={isBn ? "গড় অর্ডার মূল্য" : "Avg Order Value"} value={formatAmount(sales.average_order_value, "en", 0)} tone="blue" icon={Receipt} />
              <StatTile label={isBn ? "কনভার্সন রেট" : "Conversion Rate"} value={`${sales.conversion_rate}%`} tone="violet" icon={Percent} />
              <StatTile label={isBn ? "কার্ট ছাড়ার হার" : "Cart Abandonment"} value={`${sales.cart_abandonment_rate}%`} tone="orange" icon={ShoppingCart} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted mb-1">{isBn ? "কেনাকাটার ফানেল" : "Purchase Funnel"}</p>
                {funnelData.some(f => f.value > 0) ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={funnelData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                      <XAxis dataKey="stage" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={32} />
                      <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                      <Bar dataKey="value" name={isBn ? "সংখ্যা" : "Count"} radius={[4, 4, 0, 0]}>
                        {funnelData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
              <div>
                <p className="text-xs text-muted mb-2">{isBn ? "শীর্ষ বিক্রীত পণ্য" : "Top Selling Products"}</p>
                {sales.top_selling_products.length > 0
                  ? <RankedBars rows={sales.top_selling_products.slice(0, 5).map(p => ({ label: p.name, value: p.revenue, sub: `${p.units_sold} ${isBn ? "ইউনিট" : "units"}` }))} max={maxProductRevenue} colorClass="bg-amber-600" />
                  : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
              </div>
            </div>
          </div>
        ) : <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />}
      </div>
    </div>
  );
}

// ─── Traffic tab ─────────────────────────────────────────────────────────────
// Fixed categorical order (never cycled/reassigned by rank) — last slot is reserved
// for the "Other" bucket regardless of how many real countries precede it.
const COUNTRY_COLORS = ["#2a78d6", "#1baf7a", "#4a3aa7", "#eb6834", "#e87ba4", "#9ca3af"];

function TrafficTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetTrafficMetricsQuery({ from, to });

  if (isLoading) return <TrafficSkeleton />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  const chartData = data.daily.map(d => ({
    date: fmtDate(d.date, isBn),
    [isBn ? "সেশন" : "Sessions"]: d.sessions,
    [isBn ? "ইউজার" : "Users"]: d.total_users,
  }));
  const maxSourceSessions = Math.max(...data.top_traffic_sources.map(s => s.sessions), 1);
  const countryBreakdown = data.country_breakdown ?? [];
  const countryTotal = countryBreakdown.reduce((sum, c) => sum + c.sessions, 0);
  const deviceBreakdown = data.device_breakdown ?? [];
  const maxDeviceSessions = Math.max(...deviceBreakdown.map(d => d.sessions), 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={isBn ? "মোট সেশন" : "Sessions"} value={formatNumber(data.sessions_total, "en")} tone="blue" icon={MousePointerClick} />
        <StatTile label={isBn ? "মোট ইউজার" : "Total Users"} value={formatNumber(data.users_total, "en")} tone="teal" icon={Users} />
        <StatTile label={isBn ? "নতুন ইউজার" : "New Users"} value={formatNumber(data.new_users_total, "en")} tone="violet" icon={UserPlus} />
        <StatTile label={isBn ? "ফিরে আসা ইউজার" : "Returning Users"} value={formatNumber(data.returning_users_total, "en")} tone="orange" icon={UserCheck} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <StatTile label={isBn ? "এনগেজমেন্ট রেট" : "Engagement Rate"} value={`${data.engagement_rate}%`} tone="teal" icon={Percent} />
        <StatTile label={isBn ? "বাউন্স রেট" : "Bounce Rate"} value={`${data.bounce_rate}%`} tone="orange" icon={Percent} />
        <StatTile label={isBn ? "গড় সেশন সময়" : "Avg Session Duration"} value={`${Math.round(data.avg_session_duration_seconds)}s`} tone="blue" icon={MousePointerClick} />
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-bold text-body mb-3">{isBn ? "সেশন ও ইউজার প্রবণতা" : "Sessions & Users Trend"}</h3>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={40} />
              <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
              <Line type="monotone" dataKey={isBn ? "সেশন" : "Sessions"} stroke="#2a78d6" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey={isBn ? "ইউজার" : "Users"} stroke="#1baf7a" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "শীর্ষ ট্রাফিক সোর্স" : "Top Traffic Sources"}</h3>
          {data.top_traffic_sources.length > 0 ? (
            <RankedBars
              rows={data.top_traffic_sources.map(s => ({ label: s.source, value: s.sessions }))}
              max={maxSourceSessions}
            />
          ) : <EmptyNote text={isBn ? "কোনো ট্রাফিক ডেটা নেই" : "No traffic data yet"} />}
        </div>

        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "দেশ অনুযায়ী সেশন" : "Sessions by Country"}</h3>
          {countryBreakdown.length > 0 ? (
            <div className="flex items-center gap-4">
              <ResponsiveContainer width="50%" height={200}>
                <PieChart>
                  <Pie
                    data={countryBreakdown}
                    dataKey="sessions"
                    nameKey="country"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={2}
                    strokeWidth={2}
                    stroke="#fff"
                  >
                    {countryBreakdown.map((entry, idx) => (
                      <Cell key={entry.country} fill={COUNTRY_COLORS[idx % COUNTRY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, _name, item) => {
                      const num = Number(value ?? 0);
                      return [`${formatNumber(num, "en")} (${Math.round((num / countryTotal) * 100)}%)`, item?.payload?.country];
                    }}
                    contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 min-w-0 space-y-2">
                {countryBreakdown.map((c, idx) => (
                  <div key={c.country} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 min-w-0 text-muted">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COUNTRY_COLORS[idx % COUNTRY_COLORS.length] }} />
                      <span className="truncate">{c.country}</span>
                    </span>
                    <span className="font-semibold text-body shrink-0">{Math.round((c.sessions / countryTotal) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <EmptyNote text={isBn ? "কোনো দেশের ডেটা নেই" : "No country data yet"} />}
        </div>

        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "ডিভাইস অনুযায়ী সেশন" : "Sessions by Device"}</h3>
          {deviceBreakdown.length > 0 ? (
            <RankedBars rows={deviceBreakdown.map(d => ({ label: d.device, value: d.sessions }))} max={maxDeviceSessions} colorClass="bg-violet-600" />
          ) : <EmptyNote text={isBn ? "কোনো ডিভাইস ডেটা নেই" : "No device data yet"} />}
        </div>
      </div>
    </div>
  );
}

// ─── Sales tab ───────────────────────────────────────────────────────────────
function SalesTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetSalesMetricsQuery({ from, to });

  if (isLoading) return <SalesSkeleton />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  const funnel = [
    { label: isBn ? "কার্টে যোগ" : "Add to Cart", value: data.add_to_cart_count, shade: "bg-blue-300" },
    { label: isBn ? "চেকআউট শুরু" : "Checkout Started", value: data.checkout_starts, shade: "bg-blue-500" },
    { label: isBn ? "ক্রয় সম্পন্ন" : "Purchases", value: data.purchases, shade: "bg-blue-700" },
  ];
  const funnelMax = Math.max(data.add_to_cart_count, 1);
  const maxProductRevenue = Math.max(...data.top_selling_products.map(p => p.revenue), 1);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={isBn ? "আয়" : "Revenue"} value={formatAmount(data.revenue, "en", 0)} tone="teal" icon={Wallet} />
        <StatTile label={isBn ? "গড় অর্ডার মূল্য" : "Avg Order Value"} value={formatAmount(data.average_order_value, "en", 0)} tone="blue" icon={Receipt} />
        <StatTile label={isBn ? "কনভার্সন রেট" : "Conversion Rate"} value={`${data.conversion_rate}%`} tone="violet" icon={Percent} />
        <StatTile label={isBn ? "কার্ট ছাড়ার হার" : "Cart Abandonment"} value={`${data.cart_abandonment_rate}%`} tone="orange" icon={ShoppingCart} />
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-bold text-body mb-3">{isBn ? "কেনাকাটার ফানেল" : "Purchase Funnel"}</h3>
        <RankedBars rows={funnel.map(f => ({ label: f.label, value: f.value }))} max={funnelMax} colorClass="bg-blue-600" />
      </div>

      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-bold text-body mb-3">{isBn ? "শীর্ষ বিক্রীত পণ্য" : "Top Selling Products"}</h3>
        {data.top_selling_products.length > 0 ? (
          <RankedBars
            rows={data.top_selling_products.map(p => ({ label: p.name, value: p.revenue, sub: `${p.units_sold} ${isBn ? "ইউনিট" : "units"}` }))}
            max={maxProductRevenue}
            colorClass="bg-teal-600"
          />
        ) : <EmptyNote text={isBn ? "কোনো বিক্রয় ডেটা নেই" : "No sales data yet"} />}
      </div>
    </div>
  );
}

// ─── SEO tab ─────────────────────────────────────────────────────────────────
function CwvMeter({ label, bucket }: { label: string; bucket?: { good: number; needs_improvement: number; poor: number } | null }) {
  if (!bucket) return null;
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-muted">{label}</span>
      </div>
      <div className="h-2.5 rounded-full overflow-hidden flex bg-surface-alt">
        <div className="h-full bg-green-500" style={{ width: `${bucket.good}%` }} title={`Good ${bucket.good}%`} />
        <div className="h-full bg-amber-400" style={{ width: `${bucket.needs_improvement}%` }} title={`Needs improvement ${bucket.needs_improvement}%`} />
        <div className="h-full bg-red-500" style={{ width: `${bucket.poor}%` }} title={`Poor ${bucket.poor}%`} />
      </div>
      <div className="flex justify-between text-[11px] text-muted mt-1">
        <span>{isFinite(bucket.good) ? `${bucket.good}% good` : ""}</span>
        <span>{bucket.poor}% poor</span>
      </div>
    </div>
  );
}

const PSI_CATEGORY_META: { key: PagespeedCategory; label_bn: string; label_en: string }[] = [
  { key: "performance", label_bn: "পারফরম্যান্স", label_en: "Performance" },
  { key: "accessibility", label_bn: "অ্যাক্সেসিবিলিটি", label_en: "Accessibility" },
  { key: "best_practices", label_bn: "বেস্ট প্র্যাকটিস", label_en: "Best Practices" },
  { key: "seo", label_bn: "এসইও", label_en: "SEO" },
];

const PSI_LAB_METRIC_LABELS: Record<string, { bn: string; en: string }> = {
  "first-contentful-paint": { bn: "প্রথম কন্টেন্ট পেইন্ট", en: "First Contentful Paint" },
  "largest-contentful-paint": { bn: "লার্জেস্ট কন্টেন্ট পেইন্ট", en: "Largest Contentful Paint" },
  "total-blocking-time": { bn: "টোটাল ব্লকিং টাইম", en: "Total Blocking Time" },
  "cumulative-layout-shift": { bn: "কিউমুলেটিভ লেআউট শিফট", en: "Cumulative Layout Shift" },
  "speed-index": { bn: "স্পিড ইনডেক্স", en: "Speed Index" },
};

function ScoreRing({ score }: { score: number | null }) {
  if (score === null) return <div className="w-14 h-14 rounded-full border-4 border-border flex items-center justify-center shrink-0"><span className="text-xs text-muted">—</span></div>;
  const color = score >= 90 ? "text-green-600 dark:text-green-400 border-green-100 dark:border-green-800 bg-green-50 dark:bg-green-900/20" : score >= 50 ? "text-amber-500 dark:text-amber-400 border-amber-100 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20" : "text-red-700 dark:text-red-400 border-red-100 dark:border-red-800 bg-red-50 dark:bg-red-900/20";
  return (
    <div className={`w-14 h-14 rounded-full border-4 flex items-center justify-center shrink-0 ${color}`}>
      <span className="text-lg font-bold">{score}</span>
    </div>
  );
}

function PagespeedSeoCards({ isBn }: { isBn: boolean }) {
  const [strategy, setStrategy] = useState<"MOBILE" | "DESKTOP">("MOBILE");
  const { data: result, isFetching } = useGetPagespeedSeoQuery({ strategy });
  const [refresh, { isLoading: isRefreshing }] = useRefreshPagespeedSeoMutation();

  const handleRefresh = async () => {
    try {
      await refresh().unwrap();
      toast.success(isBn ? "নতুন করে আনা হয়েছে" : "Refreshed");
    } catch {
      toast.error(isBn ? "রিফ্রেশ ব্যর্থ হয়েছে" : "Refresh failed");
    }
  };

  const toolbar = (
    <div className="flex items-center justify-between flex-wrap gap-2">
      <div className="flex gap-1 bg-surface-alt rounded-lg p-1 w-fit">
        {(["MOBILE", "DESKTOP"] as const).map(s => (
          <button
            key={s}
            onClick={() => setStrategy(s)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              strategy === s ? "bg-surface shadow-sm text-amber-700 dark:text-amber-400" : "text-muted hover:text-body"
            }`}
          >
            {s === "MOBILE" ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
            {s === "MOBILE" ? (isBn ? "মোবাইল" : "Mobile") : (isBn ? "ডেস্কটপ" : "Desktop")}
          </button>
        ))}
      </div>
      <button
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-alt text-muted border border-border hover:bg-border transition-colors disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
        {isRefreshing ? (isBn ? "রিফ্রেশ হচ্ছে..." : "Refreshing...") : (isBn ? "রিফ্রেশ" : "Refresh")}
      </button>
    </div>
  );

  if (isFetching) return (
    <div className="space-y-3">
      {toolbar}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
      </div>
    </div>
  );

  if (!result?.available) {
    return (
      <div className="space-y-3">
        {toolbar}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-1">{isBn ? "পেজস্পিড ইনসাইটস" : "PageSpeed Insights"}</h3>
          <EmptyNote text={
            result?.reason === 'no_score_returned'
              ? (isBn ? "স্কোর পাওয়া যায়নি" : "No score returned")
              : (isBn ? "কনফিগার করা হয়নি (CRUX_API_KEY)" : "Not configured (CRUX_API_KEY missing)")
          } />
        </div>
      </div>
    );
  }

  const scores = result.scores;
  const issues = result.failing_issues;
  const lab = result.lab_metrics ?? {};
  const opportunities = result.opportunities ?? [];

  return (
    <div className="space-y-3">
      {toolbar}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {PSI_CATEGORY_META.map(cat => (
          <div key={cat.key} className="bg-surface rounded-2xl border border-border shadow-sm p-4 flex items-center gap-3">
            <ScoreRing score={scores?.[cat.key] ?? null} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-body">{isBn ? cat.label_bn : cat.label_en}</p>
              <p className="text-xs text-muted mt-0.5">
                {issues?.[cat.key]?.length ? `${issues[cat.key].length} ${isBn ? "সমস্যা" : "issues"}` : (isBn ? "কোনো সমস্যা নেই" : "No issues")}
              </p>
            </div>
          </div>
        ))}
      </div>

      {Object.keys(lab).length > 0 && (
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">
            {isBn ? `ল্যাব পারফরম্যান্স মেট্রিক্স (${strategy === "MOBILE" ? "মোবাইল" : "ডেস্কটপ"})` : `Lab Performance Metrics (${strategy === "MOBILE" ? "mobile" : "desktop"})`}
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {Object.entries(lab).map(([id, value]) => (
              <div key={id}>
                <p className="text-sm font-bold text-body">{value}</p>
                <p className="text-xs text-muted">{PSI_LAB_METRIC_LABELS[id] ? (isBn ? PSI_LAB_METRIC_LABELS[id].bn : PSI_LAB_METRIC_LABELS[id].en) : id}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {opportunities.length > 0 && (
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-1">
            {isBn ? "পারফরম্যান্স সুযোগ ও ডায়াগনস্টিক" : "Performance Opportunities & Diagnostics"}
          </h3>
          <p className="text-xs text-muted mb-3">
            {isBn
              ? "লো পারফরম্যান্স স্কোরের আসল কারণ — ঠিক কী করলে পেজ দ্রুত লোড হবে"
              : "What's actually behind a low Performance score — concrete things to fix for a faster page"}
          </p>
          <ul className="divide-y divide-border">
            {opportunities.map(o => (
              <li key={o.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-body">{o.title}</p>
                  {o.display_value && <p className="text-xs text-muted mt-0.5">{o.display_value}</p>}
                </div>
                {o.savings_ms !== null && (
                  <span className="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 whitespace-nowrap">
                    {isBn ? `~${formatNumber(o.savings_ms, "bn")} ms সাশ্রয়` : `~${o.savings_ms}ms`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {PSI_CATEGORY_META.some(cat => issues?.[cat.key]?.length) && (
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-1">{isBn ? "সমাধানযোগ্য সমস্যা" : "Issues to Fix"}</h3>
          <p className="text-xs text-muted mb-3">
            {isBn ? "প্রতিটি ক্যাটাগরির সব ব্যর্থ চেক, বাকি নেই" : "Every failing check in each category, nothing held back"}
          </p>
          <div className="space-y-4">
            {PSI_CATEGORY_META.filter(cat => issues?.[cat.key]?.length).map(cat => (
              <div key={cat.key}>
                <p className="text-xs font-semibold text-muted mb-1.5">
                  {isBn ? cat.label_bn : cat.label_en} ({issues![cat.key].length})
                </p>
                <ul className="space-y-2">
                  {issues![cat.key].map((issue, idx) => (
                    <li key={idx} className="text-xs flex items-start gap-1.5">
                      <span className="text-red-400 mt-0.5">•</span>
                      <div className="min-w-0">
                        <p className="text-muted font-medium">{issue.title}</p>
                        {issue.description && (
                          <p className="text-muted text-[11px] mt-0.5">{issue.description}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function SeoTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetSeoMetricsQuery({ from, to });

  if (isLoading) return <SeoSkeleton />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  const clicksData = data.daily.map(d => ({ date: fmtDate(d.date, isBn), value: d.clicks }));
  const impressionsData = data.daily.map(d => ({ date: fmtDate(d.date, isBn), value: d.impressions }));
  const maxQueryClicks = Math.max(...data.top_queries.map(q => q.clicks), 1);
  const maxPageClicks = Math.max(...data.top_pages.map(p => p.clicks), 1);
  const cwv = data.core_web_vitals;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={isBn ? "ক্লিক" : "Clicks"} value={formatNumber(data.clicks_total, "en")} tone="blue" icon={MousePointerClick} />
        <StatTile label={isBn ? "ইমপ্রেশন" : "Impressions"} value={formatNumber(data.impressions_total, "en")} tone="teal" icon={Eye} />
        <StatTile label="CTR" value={`${data.ctr_total}%`} tone="violet" icon={Percent} />
        <StatTile label={isBn ? "গড় পজিশন" : "Avg Position"} value={`${data.avg_position}`} tone="orange" icon={ListOrdered} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "ক্লিক প্রবণতা" : "Clicks Trend"}</h3>
          {clicksData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={clicksData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={32} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                <Line type="monotone" dataKey="value" name={isBn ? "ক্লিক" : "Clicks"} stroke="#2a78d6" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
        </div>
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "ইমপ্রেশন প্রবণতা" : "Impressions Trend"}</h3>
          {impressionsData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={impressionsData} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
                <Line type="monotone" dataKey="value" name={isBn ? "ইমপ্রেশন" : "Impressions"} stroke="#1baf7a" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "শীর্ষ ১০ সার্চ কোয়েরি" : "Top 10 Search Queries"}</h3>
          {data.top_queries.length > 0 ? (
            <RankedBars rows={data.top_queries.map(q => ({ label: q.query, value: q.clicks, sub: `#${q.position}` }))} max={maxQueryClicks} />
          ) : <EmptyNote text={isBn ? "কোনো কোয়েরি ডেটা নেই" : "No query data yet"} />}
        </div>
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "শীর্ষ ১০ ল্যান্ডিং পেজ" : "Top 10 Landing Pages"}</h3>
          {data.top_pages.length > 0 ? (
            <RankedBars rows={data.top_pages.map(p => ({ label: p.page, value: p.clicks, sub: `#${p.position}` }))} max={maxPageClicks} colorClass="bg-teal-600" />
          ) : <EmptyNote text={isBn ? "কোনো পেজ ডেটা নেই" : "No page data yet"} />}
        </div>
      </div>

      {data.keyword_position_history.length > 0 && (
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{isBn ? "কীওয়ার্ড পজিশন প্রবণতা (শীর্ষ ৫)" : "Keyword Position Trend (Top 5)"}</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart
              data={(() => {
                const byDate: Record<string, Record<string, number>> = {};
                data.keyword_position_history.forEach(kw => {
                  kw.daily.forEach(d => {
                    const key = fmtDate(d.date, isBn);
                    byDate[key] = byDate[key] ?? { date: key } as unknown as Record<string, number>;
                    byDate[key][kw.query] = d.position;
                  });
                });
                return Object.values(byDate);
              })()}
              margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={28} />
              <Tooltip contentStyle={{ borderRadius: "10px", border: "1px solid #e5e7eb", fontSize: "12px" }} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              {data.keyword_position_history.map((kw, i) => (
                <Line key={kw.query} type="monotone" dataKey={kw.query} stroke={COUNTRY_COLORS[i % COUNTRY_COLORS.length]} strokeWidth={2} dot={false} connectNulls />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <p className="text-xs text-muted mt-2">{isBn ? "পজিশন সংখ্যা যত কম, র‍্যাঙ্ক তত ভালো — তাই #১ (সবচেয়ে ভালো) গ্রাফের নিচে দেখানো হয়েছে" : "A lower position number is a better rank, so #1 (the best) is shown near the bottom of the chart"}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-1">{isBn ? "সার্চে দৃশ্যমান পেজ (ইনডেক্স অনুমান)" : "Pages Visible in Search (indexing proxy)"}</h3>
          <p className="text-xs text-muted mb-3">
            {isBn
              ? "সার্চ কনসোলে সঠিক ইনডেক্স সংখ্যার জন্য কোনো পাবলিক API নেই। এটি গত ১৬ মাসে কমপক্ষে একবার সার্চে দেখানো পেজের সংখ্যা — সাইটম্যাপ-ভিত্তিক পুরনো পদ্ধতির চেয়ে অনেক বেশি নির্ভরযোগ্য, কারণ ইনডেক্স না হলে কোনো পেজ সার্চে দেখানো সম্ভবই না।"
              : "Search Console has no public API for the exact indexed count. This counts distinct pages that got at least one search impression in the last 16 months — far more reliable than the old sitemap-based approach, since a page can't appear in Search at all unless Google has actually indexed it."}
          </p>
          {data.indexed_pages_estimate.available ? (
            <div className="flex items-center gap-6">
              <div>
                <p className="text-2xl font-bold text-body">{formatNumber(data.indexed_pages_estimate.indexed, "en")}</p>
                <p className="text-xs text-muted">{isBn ? "সার্চে দৃশ্যমান" : "Visible in Search"}</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-muted">{formatNumber(data.indexed_pages_estimate.submitted, "en")}</p>
                <p className="text-xs text-muted">{isBn ? "সাইটম্যাপে জমা দেওয়া" : "Submitted in Sitemap"}</p>
              </div>
            </div>
          ) : <EmptyNote text={isBn ? "কোনো সাইটম্যাপ জমা দেওয়া হয়নি" : "No sitemap submitted yet"} />}
        </div>

        <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-1">
            {cwv.available && cwv.is_all_devices
              ? (isBn ? "কোর ওয়েব ভাইটালস (সব ডিভাইস)" : "Core Web Vitals (all devices)")
              : (isBn ? "কোর ওয়েব ভাইটালস (মোবাইল)" : "Core Web Vitals (mobile)")}
          </h3>
          <p className="text-xs text-muted mb-3">
            {cwv.available && cwv.is_all_devices
              ? (isBn
                  ? "শুধু মোবাইলের জন্য যথেষ্ট ট্রাফিক ডেটা নেই, তাই মোবাইল+ডেস্কটপ মিলিয়ে দেখানো হচ্ছে।"
                  : "Not enough mobile-only traffic yet for Google to report separately — showing mobile+desktop combined instead.")
              : (isBn ? "গুগলের মোবাইল ইউজেবিলিটি রিপোর্ট বন্ধ হওয়ার পর এটিই বাস্তব বিকল্প (Chrome ইউজার ডেটা)।" : "Real substitute for Google's retired Mobile Usability report (Chrome field data).")}
          </p>
          {cwv.available ? (
            <div className="space-y-3">
              <CwvMeter label="Largest Contentful Paint (LCP)" bucket={cwv.largest_contentful_paint} />
              <CwvMeter label="Interaction to Next Paint (INP)" bucket={cwv.interaction_to_next_paint} />
              <CwvMeter label="Cumulative Layout Shift (CLS)" bucket={cwv.cumulative_layout_shift} />
            </div>
          ) : (
            <EmptyNote text={
              cwv.reason === 'insufficient_traffic_data'
                ? (isBn ? "পর্যাপ্ত ট্রাফিক ডেটা নেই (Google requires minimum sample)" : "Insufficient Chrome traffic data for this site yet")
                : (isBn ? "কনফিগার করা হয়নি (CRUX_API_KEY)" : "Not configured (CRUX_API_KEY missing)")
            } />
          )}
        </div>
      </div>

      <PagespeedSeoCards isBn={isBn} />
      <AiCitationCard isBn={isBn} />
    </div>
  );
}

// ─── AI visibility (does Gemini even mention us?) ──────────────────────────
function AiCitationCard({ isBn }: { isBn: boolean }) {
  const { data, isLoading } = useGetAiCitationCheckQuery();
  const [refresh, { isLoading: isRefreshing }] = useRefreshAiCitationCheckMutation();

  const handleRefresh = async () => {
    try {
      await refresh().unwrap();
    } catch {
      toast.error(isBn ? "চেক করা যায়নি" : "Check failed");
    }
  };

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <div>
          <h3 className="text-sm font-bold text-body">{isBn ? "এআই দৃশ্যমানতা (Gemini)" : "AI Visibility (Gemini)"}</h3>
          <p className="text-xs text-muted mt-0.5">
            {isBn ? "ক্রেতারা যেমন প্রশ্ন করতে পারে তেমন কয়েকটি প্রশ্নে Gemini পূজারীঘরের নাম উল্লেখ করে কিনা" : "Whether Gemini mentions PujariGhar when asked realistic shopper questions"}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-alt text-muted border border-border hover:bg-border transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          {isRefreshing ? (isBn ? "চেক হচ্ছে..." : "Checking...") : (isBn ? "এখনই চেক করুন" : "Check Now")}
        </button>
      </div>

      {isLoading ? (
        <Skeleton className="h-32 rounded-2xl" />
      ) : !data ? (
        <EmptyNote text={isBn ? "এখনো চেক করা হয়নি — \"এখনই চেক করুন\" চাপুন" : "Not checked yet — click \"Check Now\""} />
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <StatTile label={isBn ? "উল্লেখ পাওয়া গেছে" : "Mentioned In"} value={`${data.cited_count} / ${data.total_prompts}`} tone={data.cited_count > 0 ? "teal" : "orange"} />
            <StatTile label={isBn ? "উল্লেখ হার" : "Citation Rate"} value={`${data.citation_rate}%`} tone="violet" />
          </div>
          <div className="space-y-2">
            {data.results.map(r => (
              <div key={r.key} className="flex items-start gap-2 py-2 border-b last:border-0 text-sm">
                {r.cited ? (
                  <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                ) : (
                  <span className="w-4 h-4 rounded-full border-2 border-muted shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-body">{r.prompt}</p>
                  <p className="text-xs text-muted mt-0.5">{r.cited ? (isBn ? "উল্লেখ করা হয়েছে" : "Mentioned") : (isBn ? "উল্লেখ করা হয়নি" : "Not mentioned")}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Connect / picker states ────────────────────────────────────────────────
function ConnectCard({ isBn }: { isBn: boolean }) {
  const [trigger, { isFetching }] = useLazyGetGoogleConnectUrlQuery();

  const handleConnect = async () => {
    try {
      const res = await trigger().unwrap();
      window.location.href = res.auth_url;
    } catch {
      toast.error(isBn ? "সংযোগ শুরু করা যায়নি" : "Could not start connection");
    }
  };

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-10 flex flex-col items-center text-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
        <LinkIcon className="w-7 h-7 text-blue-600" />
      </div>
      <div>
        <h2 className="text-base font-bold text-body">{isBn ? "গুগল অ্যানালিটিক্স ও সার্চ কনসোল সংযুক্ত করুন" : "Connect Google Analytics & Search Console"}</h2>
        <p className="text-sm text-muted mt-1 max-w-md">
          {isBn
            ? "আপনার গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করুন যাতে ট্রাফিক, বিক্রয় ও এসইও ডেটা এখানেই দেখতে পারেন।"
            : "Sign in with your Google account to see traffic, sales, and SEO data right here."}
        </p>
      </div>
      <button onClick={handleConnect} disabled={isFetching} className="btn-primary">
        {isFetching ? (isBn ? "সংযোগ হচ্ছে..." : "Connecting...") : (isBn ? "গুগল দিয়ে সংযুক্ত করুন" : "Connect with Google")}
      </button>
    </div>
  );
}

function PickerCard({ isBn }: { isBn: boolean }) {
  const { data, isLoading } = useGetGooglePropertiesQuery();
  const [selectProperty, { isLoading: isSaving }] = useSelectGooglePropertyMutation();
  const [propertyId, setPropertyId] = useState("");
  const [siteUrl, setSiteUrl] = useState("");

  const handleSave = async () => {
    if (!propertyId || !siteUrl) return;
    const prop = data?.ga4_properties.find(p => p.property_id === propertyId);
    try {
      await selectProperty({ ga4_property_id: propertyId, ga4_property_name: prop?.display_name ?? "", gsc_site_url: siteUrl }).unwrap();
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "সংরক্ষণ ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  if (isLoading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-6 max-w-lg mx-auto">
      <div className="flex items-center gap-2 mb-1">
        <CheckCircle2 className="w-5 h-5 text-green-600" />
        <h2 className="text-base font-bold text-body">{isBn ? "সংযুক্ত হয়েছে — এখন নির্বাচন করুন" : "Connected — now pick your property"}</h2>
      </div>
      <p className="text-sm text-muted mb-4">
        {isBn ? "কোন GA4 প্রপার্টি ও সার্চ কনসোল সাইট থেকে ডেটা আনতে চান তা বেছে নিন।" : "Choose which GA4 property and Search Console site to pull data from."}
      </p>
      <div className="space-y-4">
        <FloatingSelect
          label={isBn ? "GA4 প্রপার্টি" : "GA4 Property"}
          value={propertyId}
          onChange={setPropertyId}
          options={(data?.ga4_properties ?? []).map(p => ({ value: p.property_id, label: `${p.account_name} — ${p.display_name}` }))}
        />
        <FloatingSelect
          label={isBn ? "সার্চ কনসোল সাইট" : "Search Console Site"}
          value={siteUrl}
          onChange={setSiteUrl}
          options={(data?.gsc_sites ?? []).map(s => ({ value: s.site_url, label: s.site_url }))}
        />
        <button onClick={handleSave} disabled={isSaving || !propertyId || !siteUrl} className="btn-primary w-full">
          {isSaving ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save & Continue")}
        </button>
      </div>
    </div>
  );
}

// ─── Operations tab (own database — repeat purchase/LTV, stock-outs,
// courier fulfillment, COD vs prepaid, promo margin, payment failures) ─────
function StatCard({ label, value, tone = "gray" }: { label: string; value: string; tone?: "teal" | "amber" | "red" | "blue" | "gray" }) {
  const toneClass = {
    teal: "bg-teal-700", amber: "bg-amber-700", red: "bg-red-600", blue: "bg-blue-600", gray: "bg-gray-600",
  }[tone];
  return (
    <div className={`${toneClass} rounded-2xl p-4 shadow-sm`}>
      <p className="text-xs text-white/80 mb-1">{label}</p>
      <p className="text-xl font-bold text-white">{value}</p>
    </div>
  );
}

type OpsSubTabId = "repeat" | "stockout" | "courier" | "cod" | "promo" | "gateway";

function RepeatPurchaseTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetRepeatPurchaseReportQuery({ from, to });
  const locale = useLocale();
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label={isBn ? "মোট গ্রাহক" : "Total Customers"} value={formatNumber(data.total_customers, "en")} tone="blue" />
        <StatCard label={isBn ? "পুনরায় ক্রয়কারী" : "Repeat Customers"} value={formatNumber(data.repeat_customers, "en")} tone="teal" />
        <StatCard label={isBn ? "রিপিট রেট" : "Repeat Rate"} value={`${data.repeat_rate}%`} tone="amber" />
        <StatCard label={isBn ? "গড় লাইফটাইম ভ্যালু" : "Average LTV"} value={formatAmount(data.average_ltv, "en", 0)} tone="gray" />
      </div>
      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-bold text-body mb-3">{isBn ? "শীর্ষ গ্রাহক (জীবনকাল মূল্য অনুযায়ী)" : "Top Customers (by lifetime value)"}</h3>
        {data.top_customers.length > 0 ? (
          <div className="space-y-2">
            {data.top_customers.map(c => (
              <div key={c.customer_id} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
                <span className="text-body">{isBn ? c.name_bn || c.name_en : c.name_en || c.name_bn}</span>
                <span className="text-muted">{c.order_count} {isBn ? "অর্ডার" : "orders"}</span>
                <span className="font-bold text-body">{formatAmount(c.total_spend, locale, 0)}</span>
              </div>
            ))}
          </div>
        ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
      </div>
    </div>
  );
}

function StockoutTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetStockoutFrequencyReportQuery({ from, to });
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <StatCard label={isBn ? "মোট স্টকআউট ঘটনা" : "Total Stock-out Events"} value={formatNumber(data.total_stockout_events, "en")} tone="red" />
        <StatCard label={isBn ? "প্রভাবিত পণ্য" : "Affected Products"} value={formatNumber(data.affected_products, "en")} tone="amber" />
      </div>
      <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
        <h3 className="text-sm font-bold text-body mb-3">{isBn ? "সবচেয়ে বেশি স্টকআউট হওয়া পণ্য" : "Most Frequently Stocked-out Products"}</h3>
        {data.top_products.length > 0 ? (
          <div className="space-y-2">
            {data.top_products.map(p => (
              <div key={`${p.product_id}-${p.variant_id ?? ""}`} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
                <span className="text-body">{isBn ? p.name_bn : p.name_en}</span>
                <span className="font-bold text-body">{p.count} {isBn ? "বার" : "times"}</span>
              </div>
            ))}
          </div>
        ) : <EmptyNote text={isBn ? "কোনো স্টকআউট ঘটনা নেই" : "No stock-out events"} />}
      </div>
    </div>
  );
}

function OpsCourierTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetCourierFulfillmentReportQuery({ from, to });
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <h3 className="text-sm font-bold text-body mb-3">{isBn ? "কুরিয়ার অনুযায়ী ডেলিভারি সময়" : "Fulfillment Time by Courier"}</h3>
      {data.providers.length > 0 ? (
        <div className="space-y-3">
          {data.providers.map(p => (
            <div key={p.provider_code} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
              <span className="text-body font-medium">{p.provider}</span>
              <span className="text-muted">{p.assigned} {isBn ? "নির্ধারিত" : "assigned"} · {p.delivered} {isBn ? "ডেলিভারি" : "delivered"} ({p.delivery_rate}%)</span>
              <span className="font-bold text-body">{p.average_hours !== null ? `${p.average_hours} ${isBn ? "ঘণ্টা" : "hrs"}` : "—"}</span>
            </div>
          ))}
        </div>
      ) : <EmptyNote text={isBn ? "কোনো ডেটা নেই" : "No data yet"} />}
    </div>
  );
}

function CodVsPrepaidTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetCodVsPrepaidReportQuery({ from, to });
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  const rows = [
    { label: isBn ? "ক্যাশ অন ডেলিভারি (COD)" : "Cash on Delivery (COD)", bucket: data.cod },
    { label: isBn ? "প্রিপেইড" : "Prepaid", bucket: data.prepaid },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {rows.map(({ label, bucket }) => (
        <div key={label} className="bg-surface rounded-2xl border border-border shadow-sm p-5">
          <h3 className="text-sm font-bold text-body mb-3">{label}</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted">{isBn ? "মোট অর্ডার" : "Total Orders"}</span><span className="font-bold text-body">{formatNumber(bucket.total_orders, "en")}</span></div>
            <div className="flex justify-between"><span className="text-muted">{isBn ? "বাতিল" : "Cancelled"}</span><span className="font-bold text-body">{bucket.cancelled} ({bucket.cancellation_rate}%)</span></div>
            <div className="flex justify-between"><span className="text-muted">{isBn ? "ফেরত" : "Returned"}</span><span className="font-bold text-body">{bucket.returned} ({bucket.return_rate}%)</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PromoMarginTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetPromoMarginReportQuery({ from, to });
  const locale = useLocale();
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <h3 className="text-sm font-bold text-body mb-1">{isBn ? "প্রোমো কোড ছাড়ের প্রভাব" : "Promo Code Discount Impact"}</h3>
      <p className="text-xs text-muted mb-3">
        {isBn ? "এটি মোট আয়ের তুলনায় ছাড়ের পরিমাণ দেখায় — পণ্যের ক্রয়মূল্য বাদ দিয়ে সম্পূর্ণ মুনাফা হিসাব নয়।" : "Shows discount given vs. revenue driven — not a full margin calculation (that would need per-item cost)."}
      </p>
      {data.codes.length > 0 ? (
        <div className="space-y-2">
          {data.codes.map(c => (
            <div key={c.code} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
              <span className="font-mono font-medium text-body">{c.code}</span>
              <span className="text-muted">{c.orders} {isBn ? "অর্ডার" : "orders"}</span>
              <span className="text-amber-700 dark:text-amber-400">-{formatAmount(c.total_discount, locale, 0)}</span>
              <span className="font-bold text-body">{formatAmount(c.total_revenue, locale, 0)} ({c.discount_pct_of_revenue}%)</span>
            </div>
          ))}
        </div>
      ) : <EmptyNote text={isBn ? "কোনো প্রোমো কোড ব্যবহার হয়নি" : "No promo codes used"} />}
    </div>
  );
}

function PaymentFailureTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const { data, isLoading } = useGetPaymentGatewayFailureReportQuery({ from, to });
  if (isLoading) return <Skeleton className="h-60 rounded-2xl" />;
  if (!data) return <EmptyNote text={isBn ? "ডেটা লোড করা যায়নি" : "Could not load data"} />;

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-sm p-5">
      <h3 className="text-sm font-bold text-body mb-3">{isBn ? "পেমেন্ট গেটওয়ে ব্যর্থতার হার" : "Payment Gateway Failure Rate"}</h3>
      {data.gateways.length > 0 ? (
        <div className="space-y-3">
          {data.gateways.map(g => (
            <div key={g.payment_method} className="flex items-center justify-between py-2 border-b last:border-0 text-sm">
              <span className="font-medium text-body">{g.payment_method}</span>
              <span className="text-muted">{g.attempts} {isBn ? "প্রচেষ্টা" : "attempts"} · {g.confirmed} {isBn ? "সফল" : "confirmed"} · {g.failed} {isBn ? "ব্যর্থ" : "failed"}</span>
              <span className={`font-bold ${g.failure_rate > 20 ? "text-red-600" : "text-body"}`}>{g.failure_rate}%</span>
            </div>
          ))}
        </div>
      ) : <EmptyNote text={isBn ? "কোনো পেমেন্ট প্রচেষ্টা নেই" : "No payment attempts yet"} />}
    </div>
  );
}

function OperationsTab({ from, to, isBn }: { from: string; to: string; isBn: boolean }) {
  const [opsFilters, setOpsFilters] = useUrlFilters({ opsTab: "repeat" as OpsSubTabId });
  const active = opsFilters.opsTab;
  const setActive = (id: OpsSubTabId) => setOpsFilters({ opsTab: id });

  const SUB_TABS: { id: OpsSubTabId; label_bn: string; label_en: string }[] = [
    { id: "repeat", label_bn: "পুনরায় ক্রয়", label_en: "Repeat Purchase" },
    { id: "stockout", label_bn: "স্টকআউট", label_en: "Stock-outs" },
    { id: "courier", label_bn: "কুরিয়ার", label_en: "Courier" },
    { id: "cod", label_bn: "COD বনাম প্রিপেইড", label_en: "COD vs Prepaid" },
    { id: "promo", label_bn: "প্রোমো মার্জিন", label_en: "Promo Margin" },
    { id: "gateway", label_bn: "পেমেন্ট ব্যর্থতা", label_en: "Payment Failures" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-surface-alt rounded-xl p-1 w-fit flex-wrap">
        {SUB_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActive(tab.id)}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              active === tab.id ? "bg-surface shadow-sm text-amber-700 dark:text-amber-400" : "text-muted hover:text-body"
            }`}
          >
            {isBn ? tab.label_bn : tab.label_en}
          </button>
        ))}
      </div>

      {active === "repeat" && <RepeatPurchaseTab from={from} to={to} isBn={isBn} />}
      {active === "stockout" && <StockoutTab from={from} to={to} isBn={isBn} />}
      {active === "courier" && <OpsCourierTab from={from} to={to} isBn={isBn} />}
      {active === "cod" && <CodVsPrepaidTab from={from} to={to} isBn={isBn} />}
      {active === "promo" && <PromoMarginTab from={from} to={to} isBn={isBn} />}
      {active === "gateway" && <PaymentFailureTab from={from} to={to} isBn={isBn} />}
    </div>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────
type TabId = "overview" | "traffic" | "seo" | "sales" | "operations";

export default function AnalyticsPage() {
  const locale = useLocale();
  const isBn = locale === "bn";
  const router = useRouter();
  const searchParams = useSearchParams();

  const { data: status, isLoading: statusLoading } = useGetGoogleStatusQuery();
  const [disconnect] = useDisconnectGoogleMutation();
  const [tabFilters, setTabFilters] = useUrlFilters({ tab: "overview" as TabId });
  const active = tabFilters.tab;
  const setActive = (id: TabId) => setTabFilters({ tab: id });
  const [from, setFrom] = useState(daysAgoIso(29));
  const [to, setTo] = useState(todayIso());

  useEffect(() => {
    if (searchParams.get("connected")) {
      toast.success(isBn ? "গুগল সফলভাবে সংযুক্ত হয়েছে" : "Google account connected successfully");
      router.replace("/admin/analytics");
    } else if (searchParams.get("error")) {
      toast.error(isBn ? "সংযোগ ব্যর্থ হয়েছে, আবার চেষ্টা করুন" : "Connection failed, please try again");
      router.replace("/admin/analytics");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDisconnect = async () => {
    if (!confirm(isBn ? "সংযোগ বিচ্ছিন্ন করতে চান?" : "Disconnect Google account?")) return;
    try {
      await disconnect().unwrap();
      toast.success(isBn ? "সংযোগ বিচ্ছিন্ন হয়েছে" : "Disconnected");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed");
    }
  };

  const TABS: { id: TabId; icon: React.ReactNode; label_bn: string; label_en: string }[] = useMemo(() => [
    { id: "overview", icon: <BarChart3 className="w-4 h-4" />, label_bn: "ওভারভিউ", label_en: "Overview" },
    { id: "traffic", icon: <Globe2 className="w-4 h-4" />, label_bn: "অ্যানালিটিক্স", label_en: "Analytics" },
    { id: "seo", icon: <Search className="w-4 h-4" />, label_bn: "এসইও", label_en: "SEO" },
    { id: "sales", icon: <TrendingUp className="w-4 h-4" />, label_bn: "বিক্রয়", label_en: "Sales" },
    { id: "operations", icon: <ClipboardList className="w-4 h-4" />, label_bn: "অপারেশন", label_en: "Operations" },
  ], []);

  return (
    <div className="space-y-4">
      <PageHeader
        title={isBn ? "অ্যানালিটিক্স ও এসইও" : "Analytics & SEO"}
        description={isBn ? "গুগল অ্যানালিটিক্স ও সার্চ কনসোল ডেটা একসাথে দেখুন" : "Google Analytics and Search Console data in one place"}
        actions={status?.is_connected ? (
          <button
            onClick={handleDisconnect}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-100 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
          >
            <Unplug className="w-3.5 h-3.5" />
            {isBn ? "বিচ্ছিন্ন করুন" : "Disconnect"}
          </button>
        ) : undefined}
      />

      {statusLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : !status?.is_connected ? (
        <ConnectCard isBn={isBn} />
      ) : !status.has_selection ? (
        <PickerCard isBn={isBn} />
      ) : (
        <>
          <div className="bg-surface rounded-2xl border border-border shadow-sm p-3 flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
            <div className="flex gap-1 bg-surface-alt rounded-xl p-1 w-full sm:w-fit overflow-x-auto">
              {TABS.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActive(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active === tab.id ? "bg-surface shadow-sm text-amber-700 dark:text-amber-400" : "text-muted hover:text-body"
                  }`}
                >
                  {tab.icon}
                  {isBn ? tab.label_bn : tab.label_en}
                </button>
              ))}
            </div>
            <CustomDateRangeInputs isBn={isBn} from={from} to={to} onFromChange={setFrom} onToChange={setTo} maxTo={todayIso()} size="sm" />
          </div>

          {active === "overview" && <OverviewTab from={from} to={to} isBn={isBn} onJump={setActive} />}
          {active === "traffic" && <TrafficTab from={from} to={to} isBn={isBn} />}
          {active === "seo" && <SeoTab from={from} to={to} isBn={isBn} />}
          {active === "sales" && <SalesTab from={from} to={to} isBn={isBn} />}
          {active === "operations" && <OperationsTab from={from} to={to} isBn={isBn} />}
        </>
      )}
    </div>
  );
}
