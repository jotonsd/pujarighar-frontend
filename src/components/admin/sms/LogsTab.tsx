"use client";

import { useGetSmsLogsQuery, SmsLogRow } from "@/api/sms/smsApi";
import Badge from "@/components/ui/Badge";
import { FloatingInput, FloatingSelect } from "@/components/ui/forms";
import CustomDateRangeInputs from "@/components/ui/CustomDateRangeInputs";
import { Column, ReusableTable } from "@/components/ui/ReusableTable";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { formatDate } from "@/utils/format";
import { useLocale } from "next-intl";

export default function LogsTab({ isBn }: { isBn: boolean }) {
  const locale = useLocale();
  const [filters, setFilters] = useUrlFilters({ page: 1, limit: 20, status: "", phone: "", from: "", to: "" });
  const { page, limit, status, phone, from, to } = filters;

  const { data, isLoading, isFetching } = useGetSmsLogsQuery({
    page,
    page_size: limit,
    status: status || undefined,
    phone: phone || undefined,
    from: from || undefined,
    to: to || undefined,
  });

  const columns: Column<SmsLogRow>[] = [
    {
      header: isBn ? "তারিখ" : "Date",
      accessor: r => <span className="text-xs text-muted">{formatDate(r.created_at, locale)}</span>,
      exportValue: r => new Date(r.created_at).toLocaleString(),
    },
    {
      header: isBn ? "ফোন" : "Phone",
      accessor: r => <span className="font-mono text-sm">{r.phone}</span>,
      exportValue: r => r.phone,
    },
    {
      header: isBn ? "অর্ডার নম্বর" : "Order Number",
      accessor: r => r.order_number || "—",
      exportValue: r => r.order_number || "",
    },
    {
      header: isBn ? "বার্তা" : "Message",
      accessor: r => <span className="text-xs text-muted line-clamp-2 max-w-xs block">{r.message}</span>,
      exportValue: r => r.message,
    },
    {
      header: isBn ? "খরচ" : "Cost",
      accessor: r => (
        <span className="text-xs font-medium">
          {r.segments} {isBn ? "এসএমএস" : "SMS"}
        </span>
      ),
      exportValue: r => String(r.segments),
    },
    {
      header: isBn ? "অবস্থা" : "Status",
      accessor: r => (
        <Badge variant={r.status === "SUCCESS" ? "green" : "red"}>
          {r.status === "SUCCESS" ? (isBn ? "সফল" : "Success") : (isBn ? "ব্যর্থ" : "Failed")}
        </Badge>
      ),
      exportValue: r => r.status,
    },
    {
      header: isBn ? "প্রতিক্রিয়া" : "Response",
      accessor: r => <span className="text-xs text-muted">{r.response_text || "—"}</span>,
      exportValue: r => r.response_text,
    },
  ];

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <FloatingInput label={isBn ? "ফোন নম্বর" : "Phone Number"} value={phone} onChange={e => setFilters({ phone: e.target.value, page: 1 })} />
        <FloatingSelect
          label={isBn ? "অবস্থা" : "Status"}
          value={status}
          onChange={v => setFilters({ status: v, page: 1 })}
          showClearButton={!!status}
          onClear={() => setFilters({ status: "", page: 1 })}
          options={[
            { value: "SUCCESS", label: isBn ? "সফল" : "Success" },
            { value: "FAILED", label: isBn ? "ব্যর্থ" : "Failed" },
          ]}
        />
        <div className="sm:col-span-2 lg:col-span-2 flex items-center">
          <CustomDateRangeInputs
            isBn={isBn}
            from={from}
            to={to}
            onFromChange={v => setFilters({ from: v, page: 1 })}
            onToChange={v => setFilters({ to: v, page: 1 })}
          />
        </div>
      </div>

      <ReusableTable
        data={data?.data ?? []}
        columns={columns}
        keyExtractor={r => r.id}
        isLoading={isLoading || isFetching}
        totalPages={data?.pagination?.total_pages ?? 1}
        totalRecords={data?.pagination?.total}
        currentPage={page}
        onPageChange={p => setFilters({ page: p })}
        limit={limit}
        onLimitChange={l => setFilters({ limit: l, page: 1 })}
        emptyMessage={isBn ? "কোনো এসএমএস পাঠানো হয়নি" : "No SMS sent yet"}
        exportFilename="sms-logs"
      />
    </div>
  );
}
