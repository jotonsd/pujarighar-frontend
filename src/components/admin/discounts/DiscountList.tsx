"use client";

import {
  Discount,
  useBulkDeleteDiscountMutation,
  useBulkUpdateDiscountMutation,
  useDeleteDiscountMutation,
  useGetDiscountsQuery,
  useToggleDiscountMutation,
  useUpdateDiscountMutation,
} from "@/api/discounts/discountsApi";
import { useGetCategoriesQuery } from "@/api/categories/categoriesApi";
import { useGetBrandsQuery } from "@/api/brands/brandsApi";
import ToggleSwitch from "@/components/ui/forms/ToggleSwitch";
import ConfirmModal from "@/components/ui/ConfirmModal";
import Pagination from "@/components/ui/Pagination";
import { Checkbox, FloatingInput, FloatingSelect, FloatingDatePicker } from "@/components/ui/forms";
import { Pencil, SquarePen, Trash2, Truck } from "lucide-react";
import ModalLoadingBadge from "@/components/ui/ModalLoadingBadge";
import { toast } from "@/store/toastStore";
import { getErrorMessage, getFieldErrors } from "@/utils/apiError";
import { formatAmount, formatDate, formatNumber } from "@/utils/format";
import { useLocale } from "next-intl";
import { useState } from "react";
import { useUrlFilters } from "@/hooks/useUrlFilters";

type EditForm = {
  discount_type: string;
  discount_value: string;
  scope: string;
  free_delivery: boolean;
  note: string;
  start_date: string;
  end_date: string;
};

const SCOPE_LABELS: Record<string, { bn: string; en: string }> = {
  BOTH:       { bn: "অ্যাপ ও ওয়েবসাইট",  en: "App & Website" },
  MOBILE_APP: { bn: "শুধু অ্যাপ",         en: "App Only" },
  WEBSITE:    { bn: "শুধু ওয়েবসাইট",     en: "Website Only" },
};

function EditModal({
  discount,
  isBn,
  onClose,
}: {
  discount: Discount;
  isBn: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<EditForm>({
    discount_type:  discount.discount_type,
    discount_value: discount.discount_value,
    scope:          discount.scope,
    free_delivery:  discount.free_delivery,
    note:           discount.note,
    start_date:     discount.start_date ?? "",
    end_date:       discount.end_date   ?? "",
  });
  const [update, { isLoading }] = useUpdateDiscountMutation();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const set = (key: keyof EditForm, val: string) => {
    setForm(f => ({ ...f, [key]: val }));
    setFieldErrors({});
  };

  // A discount that's neither a real price cut NOR free delivery does
  // nothing — same rule the backend enforces (DiscountSerializer.validate).
  const valueOrFreeDelivery = (!!form.discount_value && parseFloat(form.discount_value) > 0) || form.free_delivery;

  const handleSave = async () => {
    setFieldErrors({});
    if (!valueOrFreeDelivery) {
      const msg = isBn
        ? "শূন্যের বেশি একটি ছাড়ের পরিমাণ দিন, অথবা ফ্রি ডেলিভারি চালু করুন।"
        : "Enter a discount value greater than 0, or enable Free Delivery.";
      setFieldErrors({ discount_value: msg });
      toast.error(msg);
      return;
    }
    try {
      await update({
        id:             discount.id,
        discount_type:  form.discount_type,
        discount_value: form.discount_value || "0",
        scope:          form.scope,
        free_delivery:  form.free_delivery,
        note:           form.note,
        start_date:     form.start_date || null,
        end_date:       form.end_date   || null,
      }).unwrap();
      toast.success(isBn ? "আপডেট হয়েছে" : "Discount updated");
      onClose();
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, isBn ? "bn" : "en"));
    }
  };

  const startDateObj = form.start_date ? new Date(form.start_date) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="relative bg-surface rounded-2xl shadow-2xl w-full max-w-lg">
        <ModalLoadingBadge show={isLoading} label={isBn ? "সংরক্ষণ হচ্ছে..." : "Saving..."} />
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-base font-bold text-body">
            {isBn ? "ডিসকাউন্ট সম্পাদনা" : "Edit Discount"}
          </h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:bg-surface-alt hover:text-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-2.5 px-3 py-2 bg-background rounded-lg text-xs text-muted">
            {discount.product_image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={discount.product_image} alt="" className="w-8 h-8 object-cover rounded-md border border-border shrink-0" />
            ) : (
              <div className="w-8 h-8 rounded-md border border-border bg-surface flex items-center justify-center text-muted text-xs shrink-0">—</div>
            )}
            <span>
              {isBn ? "পণ্য: " : "Product: "}
              <span className="font-semibold text-muted">
                {isBn ? discount.product_name_bn : discount.product_name_en}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FloatingSelect
              label={isBn ? "ছাড়ের ধরন" : "Discount Type"}
              value={form.discount_type}
              onChange={val => set("discount_type", val)}
            >
              <option value="PERCENTAGE">{isBn ? "শতাংশ (%)" : "Percentage (%)"}</option>
              <option value="FLAT">{isBn ? "নির্দিষ্ট পরিমাণ (৳)" : "Flat Amount (৳)"}</option>
            </FloatingSelect>

            <FloatingInput
              label={form.discount_type === "PERCENTAGE"
                ? (isBn ? "ছাড় (%)" : "Discount (%)")
                : (isBn ? "ছাড় (৳)" : "Discount (৳)")}
              type="number"
              min="0"
              step="0.01"
              value={form.discount_value}
              onChange={e => set("discount_value", e.target.value)}
              error={fieldErrors.discount_value}
            />

            <FloatingDatePicker
              label={isBn ? "শুরুর তারিখ" : "Start Date"}
              value={form.start_date}
              onChange={val => set("start_date", val)}
              clearable
            />
            <FloatingDatePicker
              label={isBn ? "শেষের তারিখ" : "End Date"}
              value={form.end_date}
              onChange={val => set("end_date", val)}
              minDate={startDateObj}
              clearable
            />
          </div>

          <FloatingSelect
            label={isBn ? "প্রযোজ্য মাধ্যম" : "Applies To"}
            value={form.scope}
            onChange={val => set("scope", val)}
          >
            <option value="BOTH">{isBn ? "অ্যাপ ও ওয়েবসাইট উভয়ই" : "App & Website (Both)"}</option>
            <option value="MOBILE_APP">{isBn ? "শুধু অ্যাপ" : "App Only"}</option>
            <option value="WEBSITE">{isBn ? "শুধু ওয়েবসাইট" : "Website Only"}</option>
          </FloatingSelect>

          <Checkbox
            checked={form.free_delivery}
            onChange={() => setForm(f => ({ ...f, free_delivery: !f.free_delivery }))}
            label={isBn ? "ফ্রি ডেলিভারি (এই পণ্যের ওজন ডেলিভারি চার্জে যুক্ত হবে না)" : "Free delivery (this product's weight won't count toward the delivery charge)"}
          />

          <FloatingInput
            label={isBn ? "নোট (ঐচ্ছিক)" : "Note (optional)"}
            value={form.note}
            onChange={e => set("note", e.target.value)}
          />
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-border">
          <button onClick={handleSave} disabled={isLoading || !valueOrFreeDelivery} className="btn-primary flex-1">
            {isLoading
              ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
              : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
          </button>
          <button onClick={onClose} disabled={isLoading} className="btn-secondary flex-1 disabled:opacity-60">
            {isBn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Each field has its own "include this field" checkbox since the selected
// discounts can have completely different existing values — only the
// explicitly-included fields get sent (and therefore changed), everything
// else stays exactly as it was on each discount, mirroring how
// bulk_update_discount only touches whatever keys are present in the body.
function BulkEditModal({
  ids,
  isBn,
  onClose,
}: {
  ids: string[];
  isBn: boolean;
  onClose: () => void;
}) {
  const [include, setInclude] = useState({
    discount: false,
    scope: false,
    free_delivery: false,
    is_active: false,
    start_date: false,
    end_date: false,
    note: false,
  });
  const [form, setForm] = useState({
    discount_type: "PERCENTAGE",
    discount_value: "",
    scope: "BOTH",
    free_delivery: false,
    is_active: true,
    start_date: "",
    end_date: "",
    note: "",
  });
  const [bulkUpdate, { isLoading }] = useBulkUpdateDiscountMutation();

  const toggleInclude = (key: keyof typeof include) => setInclude(i => ({ ...i, [key]: !i[key] }));
  const nothingIncluded = !Object.values(include).some(Boolean);

  const handleSave = async () => {
    if (nothingIncluded) {
      toast.error(isBn ? "অন্তত একটি ফিল্ড নির্বাচন করুন" : "Select at least one field to change");
      return;
    }
    const fields: Record<string, string | boolean | null> = {};
    if (include.discount) {
      fields.discount_type = form.discount_type;
      fields.discount_value = form.discount_value || "0";
    }
    if (include.scope) fields.scope = form.scope;
    if (include.free_delivery) fields.free_delivery = form.free_delivery;
    if (include.is_active) fields.is_active = form.is_active;
    if (include.start_date) fields.start_date = form.start_date || null;
    if (include.end_date) fields.end_date = form.end_date || null;
    if (include.note) fields.note = form.note;

    try {
      const res = await bulkUpdate({ ids, ...fields }).unwrap();
      toast.success(
        isBn ? `${res.length}টি ডিসকাউন্ট আপডেট হয়েছে` : `${res.length} discount(s) updated`
      );
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, isBn ? "bn" : "en"));
    }
  };

  const startDateObj = form.start_date ? new Date(form.start_date) : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="relative bg-surface rounded-2xl shadow-2xl w-full max-w-lg">
        <ModalLoadingBadge show={isLoading} label={isBn ? "সংরক্ষণ হচ্ছে..." : "Saving..."} />
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 className="text-base font-bold text-body">
            {isBn ? `বাল্ক সম্পাদনা (${ids.length}টি)` : `Bulk Edit (${ids.length})`}
          </h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:bg-surface-alt hover:text-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-muted">
            {isBn
              ? "শুধুমাত্র টিক দেওয়া ফিল্ডগুলো পরিবর্তন হবে — বাকিগুলো প্রতিটি ডিসকাউন্টে যেমন আছে তেমনই থাকবে।"
              : "Only checked fields will be changed — everything else stays exactly as it is on each discount."}
          </p>

          <div className="space-y-3 border border-border rounded-xl p-3">
            <div className="flex items-center gap-3">
              <Checkbox checked={include.discount} onChange={() => toggleInclude("discount")} label="" />
              <div className="grid grid-cols-2 gap-3 flex-1">
                <FloatingSelect
                  label={isBn ? "ছাড়ের ধরন" : "Discount Type"}
                  value={form.discount_type}
                  onChange={val => setForm(f => ({ ...f, discount_type: val }))}
                  disabled={!include.discount}
                >
                  <option value="PERCENTAGE">{isBn ? "শতাংশ (%)" : "Percentage (%)"}</option>
                  <option value="FLAT">{isBn ? "নির্দিষ্ট পরিমাণ (৳)" : "Flat Amount (৳)"}</option>
                </FloatingSelect>
                <FloatingInput
                  label={form.discount_type === "PERCENTAGE" ? (isBn ? "ছাড় (%)" : "Discount (%)") : (isBn ? "ছাড় (৳)" : "Discount (৳)")}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.discount_value}
                  onChange={e => setForm(f => ({ ...f, discount_value: e.target.value }))}
                  disabled={!include.discount}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.scope} onChange={() => toggleInclude("scope")} label="" />
              <FloatingSelect
                label={isBn ? "প্রযোজ্য মাধ্যম" : "Applies To"}
                value={form.scope}
                onChange={val => setForm(f => ({ ...f, scope: val }))}
                disabled={!include.scope}
              >
                <option value="BOTH">{isBn ? "অ্যাপ ও ওয়েবসাইট উভয়ই" : "App & Website (Both)"}</option>
                <option value="MOBILE_APP">{isBn ? "শুধু অ্যাপ" : "App Only"}</option>
                <option value="WEBSITE">{isBn ? "শুধু ওয়েবসাইট" : "Website Only"}</option>
              </FloatingSelect>
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.free_delivery} onChange={() => toggleInclude("free_delivery")} label="" />
              <Checkbox
                checked={form.free_delivery}
                onChange={() => setForm(f => ({ ...f, free_delivery: !f.free_delivery }))}
                label={isBn ? "ফ্রি ডেলিভারি" : "Free delivery"}
                disabled={!include.free_delivery}
              />
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.is_active} onChange={() => toggleInclude("is_active")} label="" />
              <Checkbox
                checked={form.is_active}
                onChange={() => setForm(f => ({ ...f, is_active: !f.is_active }))}
                label={isBn ? "সক্রিয়" : "Active"}
                disabled={!include.is_active}
              />
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.start_date} onChange={() => toggleInclude("start_date")} label="" />
              <div className="flex-1">
                <FloatingDatePicker
                  label={isBn ? "শুরুর তারিখ" : "Start Date"}
                  value={form.start_date}
                  onChange={val => setForm(f => ({ ...f, start_date: val }))}
                  clearable
                  disabled={!include.start_date}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.end_date} onChange={() => toggleInclude("end_date")} label="" />
              <div className="flex-1">
                <FloatingDatePicker
                  label={isBn ? "শেষের তারিখ" : "End Date"}
                  value={form.end_date}
                  onChange={val => setForm(f => ({ ...f, end_date: val }))}
                  minDate={startDateObj}
                  clearable
                  disabled={!include.end_date}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Checkbox checked={include.note} onChange={() => toggleInclude("note")} label="" />
              <div className="flex-1">
                <FloatingInput
                  label={isBn ? "নোট" : "Note"}
                  value={form.note}
                  onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                  disabled={!include.note}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-border">
          <button onClick={handleSave} disabled={isLoading || nothingIncluded} className="btn-primary flex-1">
            {isLoading
              ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
              : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
          </button>
          <button onClick={onClose} disabled={isLoading} className="btn-secondary flex-1 disabled:opacity-60">
            {isBn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ValidityInfo({ d, locale, isBn }: { d: Discount; locale: string; isBn: boolean }) {
  if (!d.start_date && !d.end_date) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const parseLocal = (s: string) => { const [y, m, day] = s.split("-").map(Number); return new Date(y, m - 1, day); };
  const expired = d.end_date && parseLocal(d.end_date) < today;
  const notStarted = d.start_date && parseLocal(d.start_date) > today;
  return (
    <div className="text-xs space-y-0.5">
      {d.start_date && (
        <p className="text-muted">
          {isBn ? "শুরু: " : "From: "}
          <span className="font-medium text-muted">{formatDate(d.start_date, locale)}</span>
        </p>
      )}
      {d.end_date && (
        <p className={expired ? "text-red-500 dark:text-red-400" : "text-muted"}>
          {isBn ? "শেষ: " : "To: "}
          <span className={`font-medium ${expired ? "text-red-700 dark:text-red-400" : "text-muted"}`}>
            {formatDate(d.end_date, locale)}
          </span>
        </p>
      )}
      {(expired || notStarted) && (
        <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${expired ? "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400" : "bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400"}`}>
          {expired
            ? (isBn ? "মেয়াদ শেষ" : "Expired")
            : (isBn ? "শুরু হয়নি" : "Not started")}
        </span>
      )}
    </div>
  );
}

function DiscountCard({
  d,
  locale,
  isBn,
  selected,
  onToggleSelect,
  onToggle,
  onEdit,
  onDelete,
}: {
  d: Discount;
  locale: string;
  isBn: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const scopeLabel = SCOPE_LABELS[d.scope] ?? SCOPE_LABELS.BOTH;
  return (
    <div className={`card flex flex-col gap-3 ${selected ? "ring-2 ring-amber-400" : ""}`}>
      <div className="flex items-start gap-2.5">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggleSelect}
          className="w-4 h-4 mt-3.5 rounded border-border shrink-0 text-amber-500 focus:ring-amber-400 cursor-pointer"
        />
        {d.product_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={d.product_image} alt="" className="w-11 h-11 object-cover rounded-md border border-border shrink-0" />
        ) : (
          <div className="w-11 h-11 rounded-md border border-border bg-background flex items-center justify-center text-muted text-xs shrink-0">—</div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-medium text-body truncate">{isBn ? d.product_name_bn : d.product_name_en}</p>
          <p className="text-xs text-muted font-mono">{d.product_sku}</p>
        </div>
        <ToggleSwitch
          checked={d.is_active}
          onChange={onToggle}
          activeLabel={isBn ? "সক্রিয়" : "Active"}
          inactiveLabel={isBn ? "নিষ্ক্রিয়" : "Inactive"}
        />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-base font-bold text-amber-700 dark:text-amber-400">
          {d.discount_type === "PERCENTAGE"
            ? `${formatNumber(d.discount_value, locale)}% ${isBn ? "ছাড়" : "OFF"}`
            : `${formatAmount(d.discount_value, locale, 0)} ${isBn ? "ছাড়" : "OFF"}`}
        </span>
        <div className="flex flex-wrap gap-1 justify-end">
          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
            {isBn ? scopeLabel.bn : scopeLabel.en}
          </span>
          {d.free_delivery && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400">
              <Truck className="w-2.5 h-2.5" />
              {isBn ? "ফ্রি ডেলিভারি" : "Free Delivery"}
            </span>
          )}
        </div>
      </div>

      {d.note && <p className="text-sm text-muted">{d.note}</p>}

      <ValidityInfo d={d} locale={locale} isBn={isBn} />

      <div className="flex items-center justify-between pt-2 border-t border-border">
        <span className="text-xs text-muted">{formatDate(d.created_at, locale)}</span>
        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
            title={isBn ? "সম্পাদনা" : "Edit"}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors"
            title={isBn ? "মুছুন" : "Delete"}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DiscountList() {
  const locale = useLocale();
  const isBn = locale === "bn";

  const [{ page, category, brand }, setFilters] = useUrlFilters({ page: 1, category: "", brand: "" });
  const setPage = (p: number) => setFilters({ page: p });
  const setCategory = (v: string) => setFilters({ category: v, page: 1 });
  const setBrand = (v: string) => setFilters({ brand: v, page: 1 });
  const { data, isLoading, isFetching } = useGetDiscountsQuery({ page, page_size: 12, category, brand });
  const discounts = data?.data ?? [];
  const { data: categories = [] } = useGetCategoriesQuery();
  const { data: brands = [] } = useGetBrandsQuery();

  const [toggle] = useToggleDiscountMutation();
  const [remove] = useDeleteDiscountMutation();
  const [bulkRemove, { isLoading: bulkDeleting }] = useBulkDeleteDiscountMutation();

  const [editTarget, setEditTarget] = useState<Discount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Discount | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  const toggleSelect = (id: string) =>
    setSelectedIds(ids => (ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]));
  const allSelected = discounts.length > 0 && discounts.every(d => selectedIds.includes(d.id));
  const toggleSelectAll = () =>
    setSelectedIds(allSelected ? [] : discounts.map(d => d.id));
  const clearSelection = () => setSelectedIds([]);

  const handleToggle = async (id: string) => {
    try {
      await toggle(id).unwrap();
    } catch (err) {
      toast.error(getErrorMessage(err, isBn ? "bn" : "en"));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await remove(deleteTarget.id).unwrap();
      toast.success(isBn ? "মুছে ফেলা হয়েছে" : "Deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, isBn ? "bn" : "en"));
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      const res = await bulkRemove(selectedIds).unwrap();
      toast.success(isBn ? `${res.deleted}টি ডিসকাউন্ট মুছে ফেলা হয়েছে` : `${res.deleted} discount(s) deleted`);
      clearSelection();
      setBulkDeleteConfirm(false);
    } catch (err) {
      toast.error(getErrorMessage(err, isBn ? "bn" : "en"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FloatingSelect
          label={isBn ? "কেটাগরি" : "Category"}
          value={category}
          onChange={val => setCategory(val)}
          showClearButton={!!category}
          onClear={() => setCategory("")}
        >
          <option value="">{isBn ? "সব কেটাগরি" : "All categories"}</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{isBn ? c.name_bn : c.name_en}</option>
          ))}
        </FloatingSelect>
        <FloatingSelect
          label={isBn ? "ব্র্যান্ড" : "Brand"}
          value={brand}
          onChange={val => setBrand(val)}
          showClearButton={!!brand}
          onClear={() => setBrand("")}
        >
          <option value="">{isBn ? "সব ব্র্যান্ড" : "All brands"}</option>
          {brands.map(b => (
            <option key={b.id} value={b.id}>{isBn ? b.name_bn : b.name_en}</option>
          ))}
        </FloatingSelect>
      </div>

      {isLoading || isFetching ? (
        <p className="text-center text-sm text-muted py-10">{isBn ? "লোড হচ্ছে..." : "Loading..."}</p>
      ) : discounts.length === 0 ? (
        <p className="text-center text-sm text-muted py-10">{isBn ? "কোনো ডিসকাউন্ট নেই" : "No discounts yet"}</p>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Checkbox
              checked={allSelected}
              onChange={toggleSelectAll}
              label={isBn ? "সব নির্বাচন করুন" : "Select all"}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {discounts.map(d => (
              <DiscountCard
                key={d.id}
                d={d}
                locale={locale}
                isBn={isBn}
                selected={selectedIds.includes(d.id)}
                onToggleSelect={() => toggleSelect(d.id)}
                onToggle={() => handleToggle(d.id)}
                onEdit={() => setEditTarget(d)}
                onDelete={() => setDeleteTarget(d)}
              />
            ))}
          </div>
        </>
      )}

      <Pagination page={page} totalPages={data?.pagination?.total_pages ?? 1} onPageChange={setPage} />

      {selectedIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-amber-50 dark:bg-amber-900/90 border border-amber-200 dark:border-amber-800 rounded-2xl shadow-lg px-4 py-2.5">
          <span className="text-sm font-medium text-amber-800 dark:text-amber-300">
            {isBn ? `${selectedIds.length}টি নির্বাচিত` : `${selectedIds.length} selected`}
          </span>
          <button
            onClick={() => setShowBulkEdit(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-medium text-body hover:bg-surface-alt transition-colors"
          >
            <SquarePen className="w-3.5 h-3.5" />
            {isBn ? "বাল্ক সম্পাদনা" : "Bulk Edit"}
          </button>
          <button
            onClick={() => setBulkDeleteConfirm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isBn ? "মুছে ফেলুন" : "Delete selected"}
          </button>
          <button onClick={clearSelection} className="text-muted hover:text-body text-xs px-1">
            {isBn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      )}

      {editTarget && (
        <EditModal
          discount={editTarget}
          isBn={isBn}
          onClose={() => setEditTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          icon="🗑️"
          title={isBn ? "ডিসকাউন্ট মুছবেন?" : "Delete discount?"}
          description={
            isBn
              ? `"${deleteTarget.product_name_bn}"-এর ডিসকাউন্টটি স্থায়ীভাবে মুছে ফেলা হবে। এটি পূর্বাবস্থায় ফেরানো যাবে না।`
              : `The discount on "${deleteTarget.product_name_en}" will be permanently deleted. This cannot be undone.`
          }
          confirmLabel={isBn ? "মুছে ফেলুন" : "Delete"}
          confirmClassName="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
          loading={deleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {showBulkEdit && (
        <BulkEditModal
          ids={selectedIds}
          isBn={isBn}
          onClose={() => {
            setShowBulkEdit(false);
            clearSelection();
          }}
        />
      )}

      {bulkDeleteConfirm && (
        <ConfirmModal
          icon="🗑️"
          title={isBn ? `${selectedIds.length}টি ডিসকাউন্ট মুছবেন?` : `Delete ${selectedIds.length} discount(s)?`}
          description={
            isBn
              ? "নির্বাচিত ডিসকাউন্টগুলো স্থায়ীভাবে মুছে ফেলা হবে। এটি পূর্বাবস্থায় ফেরানো যাবে না।"
              : "The selected discounts will be permanently deleted. This cannot be undone."
          }
          confirmLabel={isBn ? "মুছে ফেলুন" : "Delete"}
          confirmClassName="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
          loading={bulkDeleting}
          onConfirm={handleBulkDeleteConfirm}
          onCancel={() => setBulkDeleteConfirm(false)}
        />
      )}
    </div>
  );
}
