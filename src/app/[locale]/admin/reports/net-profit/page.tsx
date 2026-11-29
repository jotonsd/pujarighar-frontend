"use client";

import { useGetNetProfitReportQuery } from "@/api/reports/reportsApi";
import { FloatingDatePicker } from "@/components/ui/forms";
import PageHeader from "@/components/ui/PageHeader";
import TableSkeleton from "@/components/ui/skeletons";
import { formatAmount } from "@/utils/format";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

export default function NetProfitReportPage() {
  const t = useTranslations("accounting");
  const locale = useLocale();
  const isBn = locale === "bn";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const { data, isLoading } = useGetNetProfitReportQuery({ from, to });

  return (
    <div>
      <PageHeader
        title={isBn ? "নিট লাভ রিপোর্ট" : "Net Profit Report"}
        description={isBn ? "একটি নির্দিষ্ট সময়ের আয়, খরচ ও নিট লাভ দেখুন" : "View revenue, expense and net profit for a date range"}
      />

      <div className="flex gap-3 mb-4 max-w-sm">
        <div className="flex-1">
          <FloatingDatePicker label={isBn ? "শুরু তারিখ" : "From"} value={from} onChange={setFrom} clearable />
        </div>
        <div className="flex-1">
          <FloatingDatePicker label={isBn ? "শেষ তারিখ" : "To"} value={to} onChange={setTo} clearable />
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton columns={2} rows={3} />
      ) : (
        data && (
          <div className="space-y-4 max-w-sm">
            <div className="card">
              {[
                { label: t("revenue"), value: data.revenue, color: "text-green-600 dark:text-green-400" },
                { label: t("expense"), value: data.expense, color: "text-amber-500 dark:text-amber-400" },
                {
                  label: t("netProfit"),
                  value: data.net_profit,
                  color: Number(data.net_profit) >= 0 ? "text-green-700 dark:text-green-400" : "text-amber-700 dark:text-amber-400",
                },
              ].map(({ label, value, color }) => (
                <div key={label} className="flex justify-between py-3 border-b last:border-0">
                  <span className="text-muted">{label}</span>
                  <span className={`font-bold ${color}`}>{formatAmount(value, locale, 2)}</span>
                </div>
              ))}
            </div>

            {data.equity_shares && data.equity_shares.length > 0 && (
              <div className="card">
                <h3 className="text-sm font-semibold text-muted mb-3">
                  {isBn ? "অংশীদারদের লাভ বণ্টন" : "Partner Profit Distribution"}
                </h3>
                {data.equity_shares.map(s => (
                  <div key={s.partner_id} className="flex justify-between py-2.5 border-b last:border-0">
                    <div>
                      <p className="text-sm text-body">{isBn ? s.name_bn || s.name_en : s.name_en || s.name_bn}</p>
                      <p className="text-xs text-amber-500 dark:text-amber-400">{s.percentage}%</p>
                    </div>
                    <span className={`font-bold text-sm ${Number(s.share_amount) >= 0 ? "text-green-700 dark:text-green-400" : "text-amber-700 dark:text-amber-400"}`}>
                      {formatAmount(s.share_amount, locale, 2)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
