"use client";

import {
  useGetCategoriesQuery,
  useUpdateCategoryMutation,
} from "@/api/categories/categoriesApi";
import Badge from "@/components/ui/Badge";
import { FloatingInput } from "@/components/ui/forms";
import ToggleSwitch from "@/components/ui/forms/ToggleSwitch";
import PageHeader from "@/components/ui/PageHeader";
import TableSkeleton from "@/components/ui/skeletons";
import CategoryCreateForm from "@/components/admin/categories/CategoryCreateForm";
import { Category } from "@/lib/types";
import { toast } from "@/store/toastStore";
import { useAuthStore } from "@/store/authStore";
import { hasPermission } from "@/utils/permissions";
import { Loader2, Pencil, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

type EditForm = { name_bn: string; name_en: string; order: string };

export default function CategoriesPage() {
  const t       = useTranslations();
  const locale  = useLocale();
  const isAdmin = useAuthStore(s => hasPermission(s.user, 'categories', 'edit'));

  const { data: categories = [], isLoading } = useGetCategoriesQuery({ includeInactive: true });
  const [updateCategory, { isLoading: updating }] = useUpdateCategoryMutation();

  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId]   = useState<string | null>(null);
  const [editForm, setEditForm]     = useState<EditForm>({ name_bn: "", name_en: "", order: "0" });

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditForm({ name_bn: cat.name_bn, name_en: cat.name_en, order: String(cat.order) });
  };

  const handleUpdate = async (id: string) => {
    try {
      await updateCategory({ id, ...editForm, order: Number(editForm.order) || 0 }).unwrap();
      toast.success(locale === "bn" ? "আপডেট হয়েছে" : "Updated");
      setEditingId(null);
    } catch {
      toast.error(locale === "bn" ? "আপডেট ব্যর্থ হয়েছে" : "Update failed");
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    try { await updateCategory({ id, is_active: !current }).unwrap() }
    catch { toast.error("Failed") }
  };

  return (
    <div>
      <PageHeader
        title={locale === "bn" ? "কেটাগরি" : "Categories"}
        description={locale === "bn" ? "পণ্যের কেটাগরি তৈরি ও পরিচালনা করুন" : "Create and manage product categories"}
        {...(isAdmin && { addLabel: showCreate ? t("common.cancel") : t("common.create"), onAdd: () => setShowCreate(s => !s) })} />

      {showCreate && (
        <CategoryCreateForm onClose={() => setShowCreate(false)} />
      )}

      {isLoading ? (
        <TableSkeleton columns={6} rows={6} />
      ) : (
        <div className="bg-surface rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-800">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">{locale === "bn" ? "ক্রম" : "Order"}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">{locale === "bn" ? "নাম (বাংলা)" : "Name (BN)"}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">{locale === "bn" ? "নাম (ইংরেজি)" : "Name (EN)"}</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Slug</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map(cat => (
                  <>
                    <tr key={cat.id} className="hover:bg-surface-alt transition-colors">
                      <td className="px-4 py-3 text-sm text-muted font-mono">{cat.order}</td>
                      <td className="px-4 py-3 text-sm text-body font-medium">{cat.name_bn}</td>
                      <td className="px-4 py-3 text-sm text-muted">{cat.name_en}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{cat.slug}</td>
                      <td className="px-4 py-3">
                        {isAdmin
                          ? <ToggleSwitch checked={cat.is_active} onChange={() => toggleActive(cat.id, cat.is_active)}
                              activeLabel={t("common.active")} inactiveLabel={t("common.inactive")} />
                          : <Badge variant={cat.is_active ? "green" : "red"}>{cat.is_active ? t("common.active") : t("common.inactive")}</Badge>}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => editingId === cat.id ? setEditingId(null) : startEdit(cat)}
                              disabled={editingId === cat.id && updating}
                              title={editingId === cat.id ? t("common.cancel") : t("common.edit")}
                              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${editingId === cat.id ? "border-border bg-surface-alt text-muted hover:bg-border" : "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40"}`}>
                              {editingId === cat.id ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                            </button>
                            <Link
                              href={`/${locale}/admin/categories/${cat.id}/edit`}
                              title={locale === "bn" ? "এসইও ও বিবরণ" : "SEO & Description"}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-surface-alt text-muted hover:bg-border transition-colors"
                            >
                              <Search className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      )}
                    </tr>
                    {editingId === cat.id && (
                      <tr key={`edit-${cat.id}`} className="bg-amber-50 dark:bg-amber-900/20">
                        <td colSpan={6} className="px-4 py-3">
                          <div className="flex items-end gap-3 flex-wrap">
                            <div className="w-24">
                              <FloatingInput label={locale === "bn" ? "ক্রম" : "Order"} type="number" value={editForm.order}
                                onChange={e => setEditForm(f => ({ ...f, order: e.target.value }))} />
                            </div>
                            <div className="w-48">
                              <FloatingInput label="নাম (বাংলা)" value={editForm.name_bn}
                                onChange={e => setEditForm(f => ({ ...f, name_bn: e.target.value }))} />
                            </div>
                            <div className="w-48">
                              <FloatingInput label="Name (English)" value={editForm.name_en}
                                onChange={e => setEditForm(f => ({ ...f, name_en: e.target.value }))} />
                            </div>
                            <button onClick={() => handleUpdate(cat.id)} disabled={updating} className="btn-primary text-xs px-3 py-1.5 inline-flex items-center gap-1.5 disabled:opacity-60">
                              {updating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              {t("common.save")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
            {categories.length === 0 && <p className="text-center text-muted py-8">{t("common.noData")}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
