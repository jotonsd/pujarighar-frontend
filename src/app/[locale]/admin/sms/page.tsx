"use client";

import BulkSendTab from "@/components/admin/sms/BulkSendTab";
import LogsTab from "@/components/admin/sms/LogsTab";
import OverviewTab from "@/components/admin/sms/OverviewTab";
import SettingsTab from "@/components/admin/sms/SettingsTab";
import PageHeader from "@/components/ui/PageHeader";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { useLocale } from "next-intl";

type Tab = "overview" | "send" | "logs" | "settings";

export default function SmsDashboardPage() {
  const locale = useLocale();
  const isBn = locale === "bn";
  const [filters, setFilters] = useUrlFilters({ tab: "overview" as Tab });
  const tab = filters.tab;
  const setTab = (id: Tab) => setFilters({ tab: id });

  const tabs: { id: Tab; label_bn: string; label_en: string }[] = [
    { id: "overview", label_bn: "সারসংক্ষেপ", label_en: "Overview" },
    { id: "send", label_bn: "বাল্ক এসএমএস", label_en: "Bulk Send" },
    { id: "logs", label_bn: "লগ", label_en: "Logs" },
    { id: "settings", label_bn: "সেটিং", label_en: "Settings" },
  ];

  return (
    <div>
      <PageHeader
        title={isBn ? "এসএমএস" : "SMS"}
        description={isBn ? "গ্রাহক এসএমএস নোটিফিকেশন পাঠানো, ইতিহাস দেখা ও কনফিগার করুন" : "Send customer SMS notifications, view history, and configure your gateway"}
      />

      <div className="flex items-center gap-1 border-b border-border mb-4 overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              tab === t.id
                ? "border-amber-500 text-amber-700 dark:text-amber-400"
                : "border-transparent text-muted hover:text-body"
            }`}
          >
            {isBn ? t.label_bn : t.label_en}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab isBn={isBn} />}
      {tab === "send" && <BulkSendTab isBn={isBn} />}
      {tab === "logs" && <LogsTab isBn={isBn} />}
      {tab === "settings" && <SettingsTab isBn={isBn} />}
    </div>
  );
}
