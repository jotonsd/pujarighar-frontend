"use client";

import {
  useGetProductsQuery,
  useUpdateProductMutation,
} from "@/api/products/productsApi";
import Badge from "@/components/ui/Badge";
import ToggleSwitch from "@/components/ui/forms/ToggleSwitch";
import PageHeader from "@/components/ui/PageHeader";
import { Column, ReusableTable } from "@/components/ui/ReusableTable";
import { Product } from "@/lib/types";
import { toast } from "@/store/toastStore";
import Image from "next/image";
import { formatAmount, formatNumber } from "@/utils/format";
import { Pencil } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { hasPermission } from "@/utils/permissions";
import { useUrlFilters } from "@/hooks/useUrlFilters";

export default function PackageList() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const isAdmin = useAuthStore(s => hasPermission(s.user, 'packages', 'edit'));
  const [{ page, limit }, setFilters] = useUrlFilters({ page: 1, limit: 20 });

  const { data, isLoading, isFetching } = useGetProductsQuery({
    page,
    page_size: limit,
    is_package: "true",
    include_inactive: true,
  });
  const [updateProduct] = useUpdateProductMutation();

  const handleToggleActive = async (p: Product) => {
    try {
      await updateProduct({ id: p.id, is_active: !p.is_active }).unwrap();
    } catch {
      toast.error(locale === "bn" ? "আপডেট ব্যর্থ" : "Update failed");
    }
  };

  const discountLabel = (p: Product) => {
    if (p.discount_type === "PERCENTAGE")
      return `${formatNumber(p.discount_value, locale)}%`;
    if (p.discount_type === "FLAT")
      return formatAmount(p.discount_value, locale, 0);
    return "—";
  };

  const columns: Column<Product>[] = [
    {
      header: locale === "bn" ? "ছবি" : "Image",
      accessor: p => p.images?.[0]?.image ? (
        <Image src={p.images[0].image} alt="" width={48} height={48} quality={70} className="w-12 h-12 object-cover rounded-lg border border-border" />
      ) : (
        <div className="w-12 h-12 rounded-lg border border-border bg-background flex items-center justify-center text-muted text-xs">
          —
        </div>
      ),
      className: "px-4 py-2 w-20",
    },
    {
      header: locale === "bn" ? "নাম" : "Name",
      accessor: p => (
        <div>
          <p className="font-medium text-body">
            {locale === "bn" ? p.name_bn : p.name_en}
          </p>
          <p className="text-xs text-muted font-mono">{p.sku}</p>
        </div>
      ),
      exportValue: p => (locale === "bn" ? p.name_bn : p.name_en),
    },
    {
      header: locale === "bn" ? "উপাদান" : "Items",
      accessor: p => (
        <span className="text-sm text-muted">
          {formatNumber(p.package_items?.length ?? 0, locale)}{" "}
          {locale === "bn" ? "টি পণ্য" : "products"}
        </span>
      ),
      exportValue: p => p.package_items?.length ?? 0,
    },
    {
      header: locale === "bn" ? "ছাড়" : "Discount",
      accessor: p => (
        <span
          className={`text-sm font-bold ${p.discount_type !== "NONE" ? "text-green-600 dark:text-green-400" : "text-muted"}`}
        >
          {discountLabel(p)}
        </span>
      ),
    },
    {
      header: locale === "bn" ? "মূল্য" : "Price",
      accessor: p => (
        <span className="font-bold text-amber-700 dark:text-amber-400">
          {formatAmount(p.unit_price, locale, 0)}
        </span>
      ),
      exportValue: p => p.unit_price,
    },
    {
      header: locale === "bn" ? "স্টক" : "Stock",
      accessor: p => (
        <Badge
          className="font-bold"
          variant={Number(p.stock_on_hand) > 0 ? "green" : "red"}
        >
          {formatNumber(Math.round(Number(p.stock_on_hand)), locale)}
        </Badge>
      ),
    },
    {
      header: locale === "bn" ? "স্ট্যাটাস" : "Status",
      accessor: p => isAdmin
        ? <ToggleSwitch checked={p.is_active} onChange={() => handleToggleActive(p)}
            activeLabel={locale === "bn" ? "সক্রিয়" : "Active"} inactiveLabel={locale === "bn" ? "নিষ্ক্রিয়" : "Inactive"} />
        : <Badge variant={p.is_active ? "green" : "red"}>{p.is_active ? (locale === "bn" ? "সক্রিয়" : "Active") : (locale === "bn" ? "নিষ্ক্রিয়" : "Inactive")}</Badge>,
      className: "px-4 py-3 w-36",
    },
  ];

  return (
    <div>
      <PageHeader
        title={locale === "bn" ? "প্যাকেজ" : "Packages"}
        description={
          locale === "bn"
            ? "একাধিক পণ্য নিয়ে তৈরি প্যাকেজ পরিচালনা করুন"
            : "Manage bundles of multiple products"
        }
        {...(isAdmin && { addLabel: locale === "bn" ? "নতুন প্যাকেজ" : "New Package", onAdd: () => router.push(`/${locale}/admin/packages/new`) })}
      />

      <ReusableTable
        data={data?.data ?? []}
        columns={columns}
        keyExtractor={p => p.id}
        isLoading={isLoading || isFetching}
        totalPages={data?.pagination?.total_pages ?? 1}
        totalRecords={data?.pagination?.total}
        currentPage={page}
        onPageChange={p => setFilters({ page: p })}
        limit={limit}
        onLimitChange={l => setFilters({ limit: l, page: 1 })}
        exportFilename="packages"
        emptyMessage={locale === "bn" ? "কোনো প্যাকেজ নেই" : "No packages yet"}
        quickActions={isAdmin ? [
          {
            label: t("common.edit"),
            render: p => (
              <Link
                href={`/${locale}/admin/packages/${p.id}/edit`}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                title={t("common.edit")}
              >
                <Pencil className="w-3.5 h-3.5" />
              </Link>
            ),
          },
        ] : []}
      />
    </div>
  );
}
