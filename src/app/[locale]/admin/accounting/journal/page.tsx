"use client";

import {
  ManualJournalLine,
  useCreateManualJournalMutation,
  useGetAccountsQuery,
  useGetJournalEntriesQuery,
} from "@/api/accounting/accountingApi";
import Badge from "@/components/ui/Badge";
import { FloatingInput, FloatingSelect } from "@/components/ui/forms";
import CustomDateRangeInputs from "@/components/ui/CustomDateRangeInputs";
import PageHeader from "@/components/ui/PageHeader";
import TableSkeleton from "@/components/ui/skeletons";
import { toast } from "@/store/toastStore";
import { formatAmount } from "@/utils/format";
import { Plus, Trash2, X } from "lucide-react";
import ModalLoadingBadge from "@/components/ui/ModalLoadingBadge";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useUrlFilters } from "@/hooks/useUrlFilters";

const REF_TYPES = [
  { value: "EXPENSE", label_bn: "খরচ", label_en: "Expense" },
  { value: "EQUITY", label_bn: "ইক্যুইটি", label_en: "Equity" },
  { value: "ADJUSTMENT", label_bn: "সমন্বয়", label_en: "Adjustment" },
  { value: "PURCHASE", label_bn: "ক্রয়", label_en: "Purchase" },
];

const EMPTY_LINE = (): ManualJournalLine => ({
  account_code: "",
  debit: "",
  credit: "",
  memo_bn: "",
});

// ─── Manual Entry Modal ───────────────────────────────────────────────────────
function ManualEntryModal({
  onClose,
  isBn,
}: {
  onClose: () => void;
  isBn: boolean;
}) {
  const { data: accounts = [] } = useGetAccountsQuery();
  const [createJournal, { isLoading }] = useCreateManualJournalMutation();

  const [refType, setRefType] = useState<
    "EXPENSE" | "EQUITY" | "ADJUSTMENT" | "PURCHASE"
  >("EXPENSE");
  const [descBn, setDescBn] = useState("");
  const [descEn, setDescEn] = useState("");
  const [lines, setLines] = useState<ManualJournalLine[]>([
    EMPTY_LINE(),
    EMPTY_LINE(),
  ]);

  const totalDebit = lines.reduce(
    (s, l) => s + (parseFloat(l.debit || "0") || 0),
    0,
  );
  const totalCredit = lines.reduce(
    (s, l) => s + (parseFloat(l.credit || "0") || 0),
    0,
  );
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const updateLine = (i: number, key: keyof ManualJournalLine, val: string) =>
    setLines(prev =>
      prev.map((l, idx) => (idx === i ? { ...l, [key]: val } : l)),
    );

  const addLine = () => setLines(prev => [...prev, EMPTY_LINE()]);
  const removeLine = (i: number) =>
    setLines(prev => prev.filter((_, idx) => idx !== i));

  const handleSubmit = async () => {
    if (!descBn.trim()) {
      toast.error(isBn ? "বিবরণ আবশ্যক" : "Description required");
      return;
    }
    const validLines = lines.filter(
      l =>
        l.account_code &&
        (parseFloat(l.debit || "0") > 0 || parseFloat(l.credit || "0") > 0),
    );
    if (validLines.length < 2) {
      toast.error(
        isBn ? "কমপক্ষে ২টি লাইন প্রয়োজন" : "At least 2 lines required",
      );
      return;
    }
    if (!balanced) {
      toast.error(
        isBn ? "ডেবিট ও ক্রেডিট সমান হতে হবে" : "Debits must equal credits",
      );
      return;
    }
    try {
      await createJournal({
        description_bn: descBn,
        description_en: descEn,
        reference_type: refType,
        lines: validLines,
      }).unwrap();
      toast.success(
        isBn ? "জার্নাল এন্ট্রি তৈরি হয়েছে" : "Journal entry created",
      );
      onClose();
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed");
    }
  };

  const typeLabel: Record<string, string> = {
    ASSET: isBn ? "সম্পদ" : "Asset",
    LIABILITY: isBn ? "দায়" : "Liability",
    EQUITY: isBn ? "মূলধন" : "Equity",
    REVENUE: isBn ? "আয়" : "Revenue",
    EXPENSE: isBn ? "খরচ" : "Expense",
  };

  // Flat account options sorted by code — type shown in brackets
  const acctOptions = [...accounts]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(a => ({
      value: a.code,
      label: `${a.code} — ${isBn ? a.name_bn : a.name_en} (${typeLabel[a.account_type] ?? a.account_type})`,
    }));

  const typeOptions = REF_TYPES.map(r => ({
    value: r.value,
    label: isBn ? r.label_bn : r.label_en,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="relative bg-surface rounded-2xl shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col">
        <ModalLoadingBadge show={isLoading} label={isBn ? "সংরক্ষণ হচ্ছে..." : "Saving..."} />
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="font-bold text-body">
            {isBn ? "নতুন জার্নাল এন্ট্রি" : "New Journal Entry"}
          </h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="text-muted hover:text-body disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-auto flex-1 px-6 py-4 space-y-4">
          {/* Meta */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <FloatingSelect
              label={isBn ? "ধরন" : "Type"}
              value={refType}
              onChange={v => setRefType(v as typeof refType)}
              options={typeOptions}
              searchable={false}
              showClearButton={false}
            />
            <FloatingInput
              label={isBn ? "বিবরণ (বাংলা) *" : "Description (BN) *"}
              value={descBn}
              onChange={e => setDescBn(e.target.value)}
            />
            <FloatingInput
              label={isBn ? "বিবরণ (ইংরেজি)" : "Description (EN)"}
              value={descEn}
              onChange={e => setDescEn(e.target.value)}
            />
          </div>

          {/* Lines */}
          <div>
            <div className="space-y-2">
              {lines.map((line, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[2fr_110px_110px_1fr_auto] gap-2 items-center"
                >
                  <FloatingSelect
                    label={isBn ? "অ্যাকাউন্ট" : "Account"}
                    value={line.account_code}
                    onChange={v => updateLine(i, "account_code", v)}
                    options={acctOptions}
                    searchPlaceholder={
                      isBn ? "কোড বা নাম..." : "Code or name..."
                    }
                    showClearButton={false}
                    dropdownZIndex={1010}
                  />
                  <FloatingInput
                    label={isBn ? "ডেবিট" : "Debit"}
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.debit}
                    onChange={e => updateLine(i, "debit", e.target.value)}
                  />
                  <FloatingInput
                    label={isBn ? "ক্রেডিট" : "Credit"}
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.credit}
                    onChange={e => updateLine(i, "credit", e.target.value)}
                  />
                  <FloatingInput
                    label={isBn ? "নোট" : "Note"}
                    value={line.memo_bn || ""}
                    onChange={e => updateLine(i, "memo_bn", e.target.value)}
                  />
                  <button
                    onClick={() => removeLine(i)}
                    disabled={lines.length <= 2}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-red-100 dark:border-red-900/50 bg-red-50 dark:bg-red-900/20 text-red-400 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={addLine}
              className="mt-2 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />{" "}
              {isBn ? "লাইন যোগ করুন" : "Add line"}
            </button>
          </div>

          {/* Totals */}
          <div
            className={`flex justify-end gap-8 px-4 py-3 rounded-xl text-sm font-semibold ${balanced ? "bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800" : "bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800"}`}
          >
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">
                {isBn ? "মোট ডেবিট" : "Total Debit"}
              </p>
              <p className="text-body">
                {formatAmount(String(totalDebit.toFixed(2)), "en", 2)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">
                {isBn ? "মোট ক্রেডিট" : "Total Credit"}
              </p>
              <p className="text-body">
                {formatAmount(String(totalCredit.toFixed(2)), "en", 2)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted mb-0.5">
                {isBn ? "পার্থক্য" : "Difference"}
              </p>
              <p className={balanced ? "text-green-600 dark:text-green-400" : "text-amber-700 dark:text-amber-400"}>
                {balanced
                  ? isBn
                    ? "✓ সুষম"
                    : "✓ Balanced"
                  : formatAmount(
                      String(Math.abs(totalDebit - totalCredit).toFixed(2)),
                      "en",
                      2,
                    )}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t shrink-0">
          <button
            onClick={handleSubmit}
            disabled={isLoading || !balanced}
            className="flex-1 btn-primary disabled:opacity-50"
          >
            {isLoading
              ? isBn
                ? "সংরক্ষণ হচ্ছে..."
                : "Saving..."
              : isBn
                ? "জমা করুন"
                : "Post Entry"}
          </button>
          <button onClick={onClose} disabled={isLoading} className="flex-1 btn-secondary disabled:opacity-60">
            {isBn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
type BadgeVariant = "green" | "red" | "yellow" | "blue" | "gray" | "orange" | "purple";
const REF_BADGE: Record<
  string,
  { variant: BadgeVariant; label_bn: string; label_en: string }
> = {
  SALE:     { variant: "green",  label_bn: "বিক্রয়",  label_en: "Sale" },
  PAYMENT:  { variant: "green",  label_bn: "পেমেন্ট", label_en: "Payment" },
  PURCHASE: { variant: "blue",   label_bn: "ক্রয়",    label_en: "Purchase" },
  RETURN: { variant: "yellow", label_bn: "ফেরত", label_en: "Return" },
  EXPENSE: { variant: "orange", label_bn: "খরচ", label_en: "Expense" },
  EQUITY: { variant: "blue", label_bn: "ইক্যুইটি", label_en: "Equity" },
  ADJUSTMENT: { variant: "gray", label_bn: "সমন্বয়", label_en: "Adjustment" },
  SUPPLIER_PAYMENT: {
    variant: "green",
    label_bn: "সরবরাহকারী পেমেন্ট",
    label_en: "Supplier Payment",
  },
  CAPITAL: {
    variant: "blue",
    label_bn: "মূলধন বিনিয়োগ",
    label_en: "Capital Contribution",
  },
  LOAN_RECEIVED: {
    variant: "blue",
    label_bn: "ঋণ গ্রহণ",
    label_en: "Loan Received",
  },
  LOAN_INTEREST: {
    variant: "orange",
    label_bn: "সুদ পরিশোধ",
    label_en: "Interest Payment",
  },
  LOAN_PRINCIPAL: {
    variant: "yellow",
    label_bn: "ঋণ পরিশোধ",
    label_en: "Principal Repayment",
  },
  CASHBACK: {
    variant: "purple",
    label_bn: "ক্যাশব্যাক",
    label_en: "Cashback",
  },
  REFERRAL: {
    variant: "purple",
    label_bn: "রেফারেল বোনাস",
    label_en: "Referral Bonus",
  },
  REFERRAL_REVERSAL: {
    variant: "yellow",
    label_bn: "রেফারেল বিপরীত",
    label_en: "Referral Reversal",
  },
};

const monthStart = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};
const today = () => new Date().toISOString().slice(0, 10);

export default function JournalPage() {
  const t = useTranslations("accounting");
  const locale = useLocale();
  const isBn = locale === "bn";
  const [showForm, setShowForm] = useState(false);
  // Defaults to this month — otherwise the list silently only shows the
  // first page of ALL-time entries, oldest pages easily hiding recent ones.
  const [{ page, from, to }, setFilters] = useUrlFilters({ page: 1, from: monthStart(), to: today() });

  const { data, isLoading } = useGetJournalEntriesQuery({ page, from, to });
  const entries = data?.data ?? [];
  const totalPages = data?.pagination?.total_pages ?? 1;

  const updateFrom = (v: string) => setFilters({ from: v, page: 1 });
  const updateTo = (v: string) => setFilters({ to: v, page: 1 });

  // Server-computed across the FULL filtered date range (not just this
  // page) — falls back to summing the visible page only if, for some
  // reason, the backend didn't send totals (e.g. an older cached response).
  const totalDebitSum = data?.pagination?.total_debit != null
    ? parseFloat(data.pagination.total_debit)
    : entries.reduce((s, e) => s + (parseFloat(e.total_debit) || 0), 0);
  const totalCreditSum = data?.pagination?.total_credit != null
    ? parseFloat(data.pagination.total_credit)
    : entries.reduce((s, e) => s + (parseFloat(e.total_credit) || 0), 0);
  const allBalanced = Math.abs(totalDebitSum - totalCreditSum) < 0.01;

  return (
    <div>
      <PageHeader
        title={t("journal")}
        description={
          isBn
            ? "সকল জার্নাল এন্ট্রি দেখুন ও ম্যানুয়াল এন্ট্রি তৈরি করুন"
            : "View all journal entries and create manual entries"
        }
        addLabel={isBn ? "নতুন এন্ট্রি" : "New Entry"}
        onAdd={() => setShowForm(true)}
      />

      <div className="flex gap-3 mb-4 flex-wrap items-end">
        <CustomDateRangeInputs isBn={isBn} from={from} to={to} onFromChange={updateFrom} onToChange={updateTo} />
      </div>

      {isLoading ? (
        <TableSkeleton columns={7} rows={8} />
      ) : (
        <div className="bg-surface rounded-xl shadow-sm overflow-hidden border border-border">
          <table className="w-full text-sm">
            <thead className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isBn ? "জার্নাল নং" : "Entry #"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isBn ? "ধরন" : "Type"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isBn ? "বিবরণ" : "Description"}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isBn ? "অ্যাকাউন্ট" : "Account"}
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {t("debit")}
                </th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {t("credit")}
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  {isBn ? "তারিখ" : "Date"}
                </th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-muted">
                    {isBn ? "কোনো এন্ট্রি নেই" : "No journal entries"}
                  </td>
                </tr>
              )}

              {entries.map((entry, ei) => {
                const badge = REF_BADGE[entry.reference_type] ?? {
                  variant: "gray",
                  label_bn: entry.reference_type,
                  label_en: entry.reference_type,
                };
                return entry.lines.map((line, li) => {
                  const isFirst = li === 0;
                  const isLast = li === entry.lines.length - 1;
                  const isEven = ei % 2 === 0;

                  return (
                    <tr
                      key={line.id}
                      className={`border-b ${isLast ? "border-border" : "border-border/50"} ${isEven ? "bg-surface" : "bg-surface-alt/40"}`}
                    >
                      <td className="px-4 py-2 font-mono text-xs text-muted align-top whitespace-nowrap">
                        {isFirst ? entry.entry_number : ""}
                      </td>

                      <td className="px-4 py-2 align-top">
                        {isFirst && (
                          <div className="flex flex-wrap gap-1">
                            <Badge variant={badge.variant}>
                              {isBn ? badge.label_bn : badge.label_en}
                            </Badge>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-2 text-body font-medium align-top max-w-[160px] truncate">
                        {isFirst
                          ? isBn
                            ? entry.description_bn
                            : entry.description_en
                          : ""}
                      </td>

                      <td className="px-4 py-2 text-muted">
                        <span className="font-mono text-muted text-xs mr-1.5">
                          {line.account_code}
                        </span>
                        {isBn ? line.account_name_bn : line.account_name_en}
                      </td>

                      <td className="px-4 py-2 text-right font-bold text-body">
                        {Number(line.debit) ? (
                          formatAmount(line.debit, locale, 2)
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      <td className="px-4 py-2 text-right font-bold text-body">
                        {Number(line.credit) ? (
                          formatAmount(line.credit, locale, 2)
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      <td className="px-4 py-2 text-xs text-muted align-top whitespace-nowrap">
                        {isFirst
                          ? new Date(entry.created_at).toLocaleDateString(
                              isBn ? "bn-BD" : "en-US",
                            )
                          : ""}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>

          {entries.length > 0 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs text-muted">
                  {isBn ? "মোট ডেবিট" : "Total Debit"}: <span className="font-semibold text-body">{formatAmount(String(totalDebitSum.toFixed(2)), locale, 2)}</span>
                  {"  "}·{"  "}
                  {isBn ? "মোট ক্রেডিট" : "Total Credit"}: <span className="font-semibold text-body">{formatAmount(String(totalCreditSum.toFixed(2)), locale, 2)}</span>
                </span>
                <Badge variant={allBalanced ? "green" : "red"}>
                  {allBalanced
                    ? (isBn ? "সুষম" : "Balanced")
                    : (isBn ? "অসামঞ্জস্যপূর্ণ" : "Imbalanced")}
                </Badge>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">
                    {isBn
                      ? `পেজ ${page} / ${totalPages}`
                      : `Page ${page} of ${totalPages}`}
                  </span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setFilters({ page: Math.max(1, page - 1) })}
                      disabled={page <= 1}
                      className="px-3 py-1.5 text-xs border border-border rounded-lg disabled:opacity-40 hover:bg-surface-alt"
                    >
                      {isBn ? "পূর্ববর্তী" : "Prev"}
                    </button>
                    <button
                      onClick={() => setFilters({ page: Math.min(totalPages, page + 1) })}
                      disabled={page >= totalPages}
                      className="px-3 py-1.5 text-xs border border-border rounded-lg disabled:opacity-40 hover:bg-surface-alt"
                    >
                      {isBn ? "পরবর্তী" : "Next"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <ManualEntryModal onClose={() => setShowForm(false)} isBn={isBn} />
      )}
    </div>
  );
}
