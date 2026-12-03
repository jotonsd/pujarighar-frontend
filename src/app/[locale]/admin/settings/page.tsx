"use client";

import {
  InvoicePageSize,
  SiteSettings,
  useGetSiteSettingsQuery,
  useUpdateSiteSettingsMutation,
} from "@/api/settings/settingsApi";
import ImageUpload from "@/components/ui/ImageUpload";
import PageHeader from "@/components/ui/PageHeader";
import { FloatingInput, FloatingTextarea, FloatingSelect } from "@/components/ui/forms";
import { toast } from "@/store/toastStore";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { Bot, Building2, CreditCard, FileText, Gift, ImagePlus, Mail, MessageCircle, Plus, Send, Tag } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  useGetPaymentMethodsQuery,
  useCreatePaymentMethodMutation,
  useUpdatePaymentMethodMutation,
  useUploadPaymentMethodLogoMutation,
  PaymentMethod,
  ChargeType,
} from "@/api/paymentMethods/paymentMethodsApi";

// ── Menu config ────────────────────────────────────────────────────────────────
type SectionId = "general" | "invoice" | "mail" | "referral" | "first_order" | "payment_methods" | "telegram" | "ai_support" | "whatsapp";

const MENU: { id: SectionId; icon: React.ReactNode; label_bn: string; label_en: string }[] = [
  { id: "general",  icon: <Building2 className="w-4 h-4" />, label_bn: "সাধারণ তথ্য",   label_en: "General Info" },
  { id: "invoice",  icon: <FileText  className="w-4 h-4" />, label_bn: "চালান প্রিন্ট",  label_en: "Invoice Print" },
  { id: "mail",     icon: <Mail      className="w-4 h-4" />, label_bn: "মেইল কনফিগ",     label_en: "Mail Config" },
  { id: "referral", icon: <Gift      className="w-4 h-4" />, label_bn: "রেফারেল বোনাস",  label_en: "Referral Bonus" },
  { id: "first_order", icon: <Tag className="w-4 h-4" />, label_bn: "ছাড় ও ফ্রি ডেলিভারি", label_en: "Discounts & Free Delivery" },
  { id: "payment_methods", icon: <CreditCard className="w-4 h-4" />, label_bn: "পেমেন্ট পদ্ধতি", label_en: "Payment Methods" },
  { id: "telegram", icon: <Send      className="w-4 h-4" />, label_bn: "টেলিগ্রাম",      label_en: "Telegram" },
  { id: "ai_support", icon: <Bot     className="w-4 h-4" />, label_bn: "এআই সহায়তা",     label_en: "AI Support" },
  { id: "whatsapp", icon: <MessageCircle className="w-4 h-4" />, label_bn: "হোয়াটসঅ্যাপ", label_en: "WhatsApp" },
];

// ── Page-size options ──────────────────────────────────────────────────────────
const PAGE_SIZES: { value: InvoicePageSize; label: string; desc_bn: string; desc_en: string }[] = [
  { value: "A4",      label: "A4",         desc_bn: "২১০ × ২৯৭ মিমি — আন্তর্জাতিক স্ট্যান্ডার্ড",    desc_en: "210 × 297mm — International standard" },
  { value: "A5",      label: "A5",         desc_bn: "১৪৮ × ২১০ মিমি — A4 এর অর্ধেক",                   desc_en: "148 × 210mm — Half of A4" },
  { value: "LETTER",  label: "US Letter",  desc_bn: "২১৬ × ২৭৯ মিমি — উত্তর আমেরিকা স্ট্যান্ডার্ড",  desc_en: "216 × 279mm — North America standard" },
  { value: "THERMAL", label: "POS Thermal",desc_bn: "৮০মিমি রোল — থার্মাল প্রিন্টার রসিদ",            desc_en: "80mm roll — Thermal printer receipt" },
];

// ── General panel ──────────────────────────────────────────────────────────────
function GeneralPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    company_name_bn: settings.company_name_bn,
    company_name_en: settings.company_name_en,
    contact_phone:   settings.contact_phone,
    contact_email:   settings.contact_email,
    address_bn:      settings.address_bn,
    address_en:      settings.address_en,
    google_login_enabled:   settings.google_login_enabled ?? true,
    facebook_login_enabled: settings.facebook_login_enabled ?? true,
  });
  const [logoFiles,    setLogoFiles]    = useState<File[]>([]);
  const [faviconFiles, setFaviconFiles] = useState<File[]>([]);
  const [logoPrev,     setLogoPrev]     = useState<string | null>(settings.logo);
  const [faviconPrev,  setFaviconPrev]  = useState<string | null>(settings.favicon);
  // Guards against a refetch triggered by saving a DIFFERENT settings panel
  // (every panel shares the same 'SiteSettings' cache tag) silently wiping
  // an in-progress, unsaved edit in THIS panel.
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      company_name_bn: settings.company_name_bn,
      company_name_en: settings.company_name_en,
      contact_phone:   settings.contact_phone,
      contact_email:   settings.contact_email,
      address_bn:      settings.address_bn,
      address_en:      settings.address_en,
      google_login_enabled:   settings.google_login_enabled ?? true,
      facebook_login_enabled: settings.facebook_login_enabled ?? true,
    });
    setLogoPrev(settings.logo);
    setFaviconPrev(settings.favicon);
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      dirtyRef.current = true;
      setForm(p => ({ ...p, [key]: e.target.value }));
    };

  const handleSave = async () => {
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      if (logoFiles[0])    fd.append("logo",    logoFiles[0]);
      if (faviconFiles[0]) fd.append("favicon", faviconFiles[0]);
      await update(fd).unwrap();
      dirtyRef.current = false;
      setLogoFiles([]);
      setFaviconFiles([]);
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      {/* Logo & Favicon */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold text-muted mb-2">{isBn ? "লোগো" : "Logo"}</p>
          <ImageUpload
            existingImages={logoPrev ? [{ id: 'logo', image: logoPrev }] : []}
            onDeleteExisting={() => setLogoPrev(null)}
            onFilesChange={setLogoFiles}
            maxImages={1}
          />
        </div>
        <div>
          <p className="text-xs font-semibold text-muted mb-2">{isBn ? "ফেভিকন" : "Favicon"}</p>
          <ImageUpload
            existingImages={faviconPrev ? [{ id: 'favicon', image: faviconPrev }] : []}
            onDeleteExisting={() => setFaviconPrev(null)}
            onFilesChange={setFaviconFiles}
            maxImages={1}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FloatingInput label={isBn ? "কোম্পানির নাম (বাংলা)" : "Company Name (Bangla)"} value={form.company_name_bn} onChange={f("company_name_bn")} />
        <FloatingInput label={isBn ? "কোম্পানির নাম (ইংরেজি)" : "Company Name (English)"} value={form.company_name_en} onChange={f("company_name_en")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FloatingInput label={isBn ? "ফোন নম্বর" : "Phone Number"} value={form.contact_phone} onChange={f("contact_phone")} />
        <FloatingInput label={isBn ? "ইমেইল" : "Email"} value={form.contact_email} onChange={f("contact_email")} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FloatingTextarea label={isBn ? "ঠিকানা (বাংলা)" : "Address (Bangla)"} value={form.address_bn} onChange={f("address_bn")} rows={3} />
        <FloatingTextarea label={isBn ? "ঠিকানা (ইংরেজি)" : "Address (English)"} value={form.address_en} onChange={f("address_en")} rows={3} />
      </div>

      <div className="border-t border-border pt-4 space-y-3">
        <p className="text-xs font-semibold text-muted">{isBn ? "লগইন পদ্ধতি" : "Login Methods"}</p>
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <div
            onClick={() => { dirtyRef.current = true; setForm(p => ({ ...p, google_login_enabled: !p.google_login_enabled })); }}
            className={`mt-0.5 w-10 h-5 rounded-full transition-colors relative shrink-0 ${form.google_login_enabled ? "bg-amber-600" : "bg-surface-alt"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.google_login_enabled ? "translate-x-5" : ""}`} />
          </div>
          <div>
            <span className="text-sm font-medium text-muted">{isBn ? "Google দিয়ে লগইন/নিবন্ধন" : "Google login/register"}</span>
            <p className="text-xs text-muted mt-0.5">
              {isBn
                ? "বন্ধ করলে ওয়েবসাইটে Google বাটন আর দেখা যাবে না।"
                : "When off, the Google button is hidden on the website."}
            </p>
          </div>
        </label>
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <div
            onClick={() => { dirtyRef.current = true; setForm(p => ({ ...p, facebook_login_enabled: !p.facebook_login_enabled })); }}
            className={`mt-0.5 w-10 h-5 rounded-full transition-colors relative shrink-0 ${form.facebook_login_enabled ? "bg-amber-600" : "bg-surface-alt"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.facebook_login_enabled ? "translate-x-5" : ""}`} />
          </div>
          <div>
            <span className="text-sm font-medium text-muted">{isBn ? "Facebook দিয়ে লগইন/নিবন্ধন" : "Facebook login/register"}</span>
            <p className="text-xs text-muted mt-0.5">
              {isBn
                ? "বন্ধ করলে ওয়েবসাইটে Facebook বাটন আর দেখা যাবে না।"
                : "When off, the Facebook button is hidden on the website."}
            </p>
          </div>
        </label>
      </div>

      <button onClick={handleSave} disabled={isLoading} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── Invoice panel ──────────────────────────────────────────────────────────────
function InvoicePanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const handleSelect = async (size: InvoicePageSize) => {
    if (size === settings.invoice_page_size || isLoading) return;
    try {
      await update({ invoice_page_size: size }).unwrap();
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-2">
      {PAGE_SIZES.map(opt => {
        const selected = settings.invoice_page_size === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() => handleSelect(opt.value)}
            disabled={isLoading}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl border-2 text-left transition-all ${
              selected ? "border-amber-500 bg-amber-50 dark:bg-amber-900/30" : "border-border hover:border-amber-300 hover:bg-surface-alt"
            }`}
          >
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${selected ? "border-amber-500" : "border-border"}`}>
              {selected && <div className="w-2.5 h-2.5 rounded-full bg-amber-600" />}
            </div>
            <div className="flex-1">
              <p className={`font-semibold text-sm ${selected ? "text-amber-700 dark:text-amber-400" : "text-body"}`}>{opt.label}</p>
              <p className="text-xs text-muted mt-0.5">{isBn ? opt.desc_bn : opt.desc_en}</p>
            </div>
            {selected && (
              <span className="text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-full">
                {isBn ? "নির্বাচিত" : "Active"}
              </span>
            )}
          </button>
        );
      })}
      <p className="text-xs text-muted pt-1">
        {isBn
          ? "পরিবর্তন তাৎক্ষণিকভাবে কার্যকর — পরবর্তী চালান থেকে প্রযোজ্য।"
          : "Changes take effect immediately — applies from the next invoice."}
      </p>
    </div>
  );
}

// ── Mail panel ─────────────────────────────────────────────────────────────────
function MailPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    email_host:          settings.email_host ?? "",
    email_port:          String(settings.email_port ?? 587),
    email_host_user:     settings.email_host_user ?? "",
    email_host_password: "",
    email_use_tls:       settings.email_use_tls ?? true,
    email_default_from:  settings.email_default_from ?? "",
  });

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      email_host:          settings.email_host ?? "",
      email_port:          String(settings.email_port ?? 587),
      email_host_user:     settings.email_host_user ?? "",
      email_host_password: "",
      email_use_tls:       settings.email_use_tls ?? true,
      email_default_from:  settings.email_default_from ?? "",
    });
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dirtyRef.current = true;
      setForm(p => ({ ...p, [key]: e.target.value }));
    };

  const handleSave = async () => {
    try {
      await update({
        email_host:          form.email_host,
        email_port:          Number(form.email_port) || 587,
        email_host_user:     form.email_host_user,
        ...(form.email_host_password ? { email_host_password: form.email_host_password } : {}),
        email_use_tls:       form.email_use_tls,
        email_default_from:  form.email_default_from,
      }).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <FloatingInput label={isBn ? "SMTP হোস্ট" : "SMTP Host"} value={form.email_host} onChange={f("email_host")} placeholder="smtp.gmail.com" />
        <FloatingInput label={isBn ? "পোর্ট" : "Port"} type="number" value={form.email_port} onChange={f("email_port")} placeholder="587" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FloatingInput label={isBn ? "ইউজারনেম / ইমেইল" : "Username / Email"} value={form.email_host_user} onChange={f("email_host_user")} />
        <div>
          <FloatingInput
            label={isBn ? "পাসওয়ার্ড / অ্যাপ কী" : "Password / App Key"}
            type="password"
            value={form.email_host_password}
            onChange={f("email_host_password")}
            placeholder={settings.has_email_host_password ? (isBn ? "সংরক্ষিত আছে — পরিবর্তন করতে নতুনটি লিখুন" : "Already saved — enter a new one to change") : ""}
          />
        </div>
      </div>
      <FloatingInput label={isBn ? "ডিফল্ট প্রেরক ইমেইল" : "Default From Email"} value={form.email_default_from} onChange={f("email_default_from")} placeholder="pujarigharbd@gmail.com" />
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <div
          onClick={() => { dirtyRef.current = true; setForm(p => ({ ...p, email_use_tls: !p.email_use_tls })); }}
          className={`w-10 h-5 rounded-full transition-colors relative ${form.email_use_tls ? "bg-amber-600" : "bg-surface-alt"}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.email_use_tls ? "translate-x-5" : ""}`} />
        </div>
        <span className="text-sm text-muted">{isBn ? "TLS সক্রিয় (সুপারিশকৃত)" : "Use TLS (recommended)"}</span>
      </label>
      <button onClick={handleSave} disabled={isLoading} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── Referral panel ─────────────────────────────────────────────────────────────
function ReferralPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [amount, setAmount] = useState(settings.referral_bonus_amount ?? "8.00");
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setAmount(settings.referral_bonus_amount ?? "8.00");
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const handleSave = async () => {
    try {
      await update({ referral_bonus_amount: amount }).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      <FloatingInput
        label={isBn ? "বোনাসের পরিমাণ (৳)" : "Bonus Amount (৳)"}
        type="number"
        min="0"
        step="0.01"
        value={amount}
        onChange={e => { dirtyRef.current = true; setAmount(e.target.value); }}
      />
      <p className="text-xs text-muted">
        {isBn
          ? "রেফারেল কোড দিয়ে সাইন আপ করা গ্রাহকের প্রথম অর্ডার সম্পন্ন হলে রেফারার এই পরিমাণ ক্যাশব্যাক পাবেন।"
          : "The referrer earns this amount as cashback once the referred customer's first order is completed."}
      </p>
      <button onClick={handleSave} disabled={isLoading || !amount} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── First order discount / mobile app discount / free delivery panel ────────────
function FirstOrderDiscountPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    first_order_discount_percent: settings.first_order_discount_percent ?? "20.00",
    free_delivery_min_subtotal: settings.free_delivery_min_subtotal ?? "0",
  });

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      first_order_discount_percent: settings.first_order_discount_percent ?? "20.00",
      free_delivery_min_subtotal: settings.free_delivery_min_subtotal ?? "0",
    });
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    dirtyRef.current = true;
    setForm(p => ({ ...p, [key]: e.target.value }));
  };

  const handleSave = async () => {
    try {
      await update(form).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <FloatingInput
          label={isBn ? "প্রথম অর্ডার ছাড়ের হার (%)" : "First Order Discount (%)"}
          type="number" min="0" max="100" step="0.01"
          value={form.first_order_discount_percent}
          onChange={f("first_order_discount_percent")}
        />
        <p className="text-xs text-muted">
          {isBn
            ? "একজন নিবন্ধিত গ্রাহক নিজে সাইট থেকে চেকআউট করে প্রথমবার অর্ডার দিলে সাবটোটালের ওপর স্বয়ংক্রিয়ভাবে এই হারে ছাড় প্রয়োগ হবে। ০ দিলে এই সুবিধা বন্ধ থাকবে। গেস্ট বা POS অর্ডারে প্রযোজ্য নয়।"
            : "Automatically applied to the subtotal when a registered customer checks out their own cart for the very first time. Set to 0 to disable. Doesn't apply to guest or POS orders."}
        </p>
      </div>

      <div className="space-y-2 border-t border-border pt-4">
        <FloatingInput
          label={isBn ? "ফ্রি ডেলিভারি — সর্বনিম্ন সাবটোটাল (৳)" : "Free Delivery — Minimum Subtotal (৳)"}
          type="number" min="0" step="0.01"
          value={form.free_delivery_min_subtotal}
          onChange={f("free_delivery_min_subtotal")}
        />
        <p className="text-xs text-muted">
          {isBn
            ? "অর্ডারের সাবটোটাল (অন্যান্য ছাড়ের পর) এই পরিমাণ বা তার বেশি হলে ডেলিভারি চার্জ সম্পূর্ণ মাফ হয়ে যাবে — ওয়েবসাইট, গেস্ট ও মোবাইল অ্যাপ, সব ধরনের চেকআউটে প্রযোজ্য। ০ দিলে বন্ধ থাকবে।"
            : "Delivery charge is waived entirely once the order subtotal (after other discounts) reaches this amount — applies to every checkout channel: website, guest, and mobile app. Set to 0 to disable."}
        </p>
      </div>

      <button onClick={handleSave} disabled={isLoading} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── Payment methods panel ────────────────────────────────────────────────────────
function PaymentMethodLogo({ method, isBn }: { method: PaymentMethod; isBn: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadLogo, { isLoading }] = useUploadPaymentMethodLogoMutation();

  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      await uploadLogo({ id: method.id, file }).unwrap();
      toast.success(isBn ? "লোগো আপলোড হয়েছে" : "Logo uploaded");
    } catch {
      toast.error(isBn ? "আপলোড ব্যর্থ হয়েছে" : "Upload failed");
    }
  };

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      disabled={isLoading}
      title={isBn ? "লোগো পরিবর্তন করুন" : "Change logo"}
      className="w-9 h-9 rounded-lg border border-border bg-surface flex items-center justify-center overflow-hidden shrink-0 hover:border-amber-300 transition-colors"
    >
      {method.logo
        ? <img src={method.logo} alt={method.name_en} className="w-full h-full object-contain" />
        : <ImagePlus className="w-4 h-4 text-muted" />}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handlePick} />
    </button>
  );
}

function PaymentMethodRow({ method, isBn }: { method: PaymentMethod; isBn: boolean }) {
  const [chargeType, setChargeType] = useState<ChargeType>(method.charge_type);
  const [chargeValue, setChargeValue] = useState(method.charge_value);
  const [update, { isLoading }] = useUpdatePaymentMethodMutation();

  useEffect(() => {
    setChargeType(method.charge_type);
    setChargeValue(method.charge_value);
  }, [method]);

  const toggle = async () => {
    if (!method.is_integrated && !method.is_enabled) {
      toast.error(isBn
        ? "এই পদ্ধতির জন্য এখনো কোনো গেটওয়ে ইন্টিগ্রেশন নেই — শুধু আগে থেকে কনফিগার করে রাখতে পারবেন।"
        : "This method has no gateway integration yet — you can only pre-configure it, not enable it.");
      return;
    }
    try {
      await update({ id: method.id, is_enabled: !method.is_enabled }).unwrap();
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  const saveCharge = async () => {
    try {
      await update({ id: method.id, charge_type: chargeType, charge_value: chargeValue }).unwrap();
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  const chargeChanged = chargeType !== method.charge_type || chargeValue !== method.charge_value;

  return (
    <div className="border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PaymentMethodLogo method={method} isBn={isBn} />
          <div className="flex items-center gap-2">
            <span className="font-semibold text-body text-sm">{isBn ? method.name_bn : method.name_en}</span>
            {!method.is_integrated && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-800">
                {isBn ? "শীঘ্রই আসছে" : "Coming soon"}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={toggle}
          disabled={isLoading}
          className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${method.is_enabled ? "bg-amber-600" : "bg-surface-alt"} ${!method.is_integrated ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${method.is_enabled ? "translate-x-5" : ""}`} />
        </button>
      </div>

      <div className="flex items-end gap-2">
        <div className="w-40">
          <FloatingSelect
            label={isBn ? "গেটওয়ে চার্জ" : "Gateway Charge"}
            value={chargeType}
            onChange={val => setChargeType(val as ChargeType)}
          >
            <option value="NONE">{isBn ? "কোনো চার্জ নেই" : "No charge"}</option>
            <option value="PERCENT">{isBn ? "শতাংশ (%)" : "Percentage (%)"}</option>
            <option value="FLAT">{isBn ? "নির্দিষ্ট পরিমাণ (৳)" : "Flat amount (৳)"}</option>
          </FloatingSelect>
        </div>
        {chargeType !== "NONE" && (
          <div className="w-32">
            <FloatingInput
              label={chargeType === "PERCENT" ? (isBn ? "হার (%)" : "Rate (%)") : (isBn ? "পরিমাণ (৳)" : "Amount (৳)")}
              type="number" min="0" step="0.01"
              value={chargeValue}
              onChange={e => setChargeValue(e.target.value)}
            />
          </div>
        )}
        {chargeChanged && (
          <button onClick={saveCharge} disabled={isLoading} className="btn-primary text-xs px-3 py-2.5">
            {isBn ? "সংরক্ষণ" : "Save"}
          </button>
        )}
      </div>
    </div>
  );
}

function AddPaymentMethodForm({ isBn, onDone }: { isBn: boolean; onDone: () => void }) {
  const [form, setForm] = useState({ code: "", name_bn: "", name_en: "" });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [create, { isLoading }] = useCreatePaymentMethodMutation();

  const handleCreate = async () => {
    if (!form.code.trim() || !form.name_bn.trim() || !form.name_en.trim()) {
      toast.error(isBn ? "কোড, বাংলা ও ইংরেজি নাম আবশ্যক" : "Code, Bangla name and English name are required");
      return;
    }
    try {
      const fd = new FormData();
      fd.append("code", form.code.trim());
      fd.append("name_bn", form.name_bn.trim());
      fd.append("name_en", form.name_en.trim());
      if (logoFile) fd.append("logo", logoFile);
      await create(fd).unwrap();
      toast.success(isBn ? "যোগ করা হয়েছে" : "Added");
      onDone();
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে — এই কোড আগে থেকেই আছে কিনা দেখুন" : "Failed — check the code isn't already taken");
    }
  };

  return (
    <div className="border border-amber-200 bg-amber-50/50 rounded-xl p-4 space-y-3">
      <p className="text-xs text-muted">
        {isBn
          ? "নতুন পদ্ধতি শুধু প্রি-কনফিগার হবে (নাম, লোগো) — চালু করার আগে এর গেটওয়ে ইন্টিগ্রেশন কোড লিখে দিতে হবে।"
          : "A newly added method is pre-configured only (name, logo) — its gateway integration still needs to be built in code before it can be enabled."}
      </p>
      <div className="grid grid-cols-3 gap-2">
        <FloatingInput
          label={isBn ? "কোড (ইংরেজি, স্পেস ছাড়া)" : "Code (English, no spaces)"}
          value={form.code}
          onChange={e => setForm(p => ({ ...p, code: e.target.value }))}
          placeholder="ROCKET"
        />
        <FloatingInput
          label={isBn ? "নাম (বাংলা)" : "Name (Bangla)"}
          value={form.name_bn}
          onChange={e => setForm(p => ({ ...p, name_bn: e.target.value }))}
        />
        <FloatingInput
          label={isBn ? "নাম (ইংরেজি)" : "Name (English)"}
          value={form.name_en}
          onChange={e => setForm(p => ({ ...p, name_en: e.target.value }))}
        />
      </div>
      <div className="flex items-center gap-3">
        <label className="text-xs text-muted cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-surface hover:border-amber-300">
          <ImagePlus className="w-3.5 h-3.5" />
          {logoFile ? logoFile.name : (isBn ? "লোগো বেছে নিন (ঐচ্ছিক)" : "Choose logo (optional)")}
          <input
            type="file" accept="image/*" className="hidden"
            onChange={e => setLogoFile(e.target.files?.[0] ?? null)}
          />
        </label>
      </div>
      <div className="flex gap-2">
        <button onClick={handleCreate} disabled={isLoading} className="btn-primary text-xs px-4 py-2">
          {isLoading ? (isBn ? "যোগ করা হচ্ছে..." : "Adding...") : (isBn ? "যোগ করুন" : "Add")}
        </button>
        <button onClick={onDone} className="text-xs text-muted hover:text-body px-2">
          {isBn ? "বাতিল" : "Cancel"}
        </button>
      </div>
    </div>
  );
}

function PaymentMethodsPanel({ isBn }: { isBn: boolean }) {
  const { data: methods = [], isLoading } = useGetPaymentMethodsQuery();
  const [showAddForm, setShowAddForm] = useState(false);

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        {isBn
          ? "কাস্টমার চেকআউটে কোন পেমেন্ট পদ্ধতি দেখবে তা নিয়ন্ত্রণ করুন — ওয়েবসাইট ও মোবাইল অ্যাপ উভয় জায়গায় প্রযোজ্য। যেসব পদ্ধতির গেটওয়ে এখনো ইন্টিগ্রেট করা হয়নি সেগুলো আগে থেকে কনফিগার করে রাখা যাবে, ইন্টিগ্রেশন সম্পন্ন হওয়ার সাথে সাথেই চালু করা যাবে।"
          : "Control which payment methods customers see at checkout — applies to both the website and the mobile app. Methods with no gateway integration yet can be pre-configured now and switched on the moment that integration is built."}
      </p>
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-20 bg-surface-alt rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {methods.map(m => <PaymentMethodRow key={m.id} method={m} isBn={isBn} />)}
        </div>
      )}
      {showAddForm ? (
        <AddPaymentMethodForm isBn={isBn} onDone={() => setShowAddForm(false)} />
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-dashed border-border text-sm text-muted hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {isBn ? "নতুন পেমেন্ট পদ্ধতি যোগ করুন" : "Add New Payment Method"}
        </button>
      )}
    </div>
  );
}

// ── Telegram panel ─────────────────────────────────────────────────────────────
function TelegramPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    telegram_bot_token: "",
    telegram_chat_id:   settings.telegram_chat_id ?? "",
    telegram_courier_chat_id: settings.telegram_courier_chat_id ?? "",
  });

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      telegram_bot_token: "",
      telegram_chat_id:   settings.telegram_chat_id ?? "",
      telegram_courier_chat_id: settings.telegram_courier_chat_id ?? "",
    });
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dirtyRef.current = true;
      setForm(p => ({ ...p, [key]: e.target.value }));
    };

  const handleSave = async () => {
    try {
      await update({
        ...(form.telegram_bot_token ? { telegram_bot_token: form.telegram_bot_token } : {}),
        telegram_chat_id: form.telegram_chat_id,
        telegram_courier_chat_id: form.telegram_courier_chat_id,
      }).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-800 rounded-xl p-3 text-xs text-muted space-y-1.5 leading-relaxed">
        <p className="font-semibold text-amber-700 dark:text-amber-400">
          {isBn ? "সেটআপ করবেন যেভাবে" : "How to set this up"}
        </p>
        <p>
          {isBn
            ? "১. টেলিগ্রামে @BotFather কে মেসেজ দিন, /newbot লিখুন এবং নির্দেশনা অনুসরণ করুন — এতে একটি বট টোকেন পাবেন।"
            : "1. Message @BotFather on Telegram, send /newbot, and follow the prompts — you'll get a bot token."}
        </p>
        <p>
          {isBn
            ? "২. আপনার অ্যাডমিন গ্রুপে বটটিকে যোগ করুন।"
            : "2. Add that bot to your admin Telegram group."}
        </p>
        <p>
          {isBn
            ? "৩. গ্রুপে একটি মেসেজ পাঠান, তারপর ব্রাউজারে খুলুন: api.telegram.org/bot<টোকেন>/getUpdates — সেখানে \"chat\":{\"id\": ...} খুঁজে সেই সংখ্যাটি (গ্রুপের জন্য মাইনাস চিহ্নসহ) নিচে বসান।"
            : "3. Send any message in the group, then open api.telegram.org/bot<TOKEN>/getUpdates in a browser — find \"chat\":{\"id\": ...} and enter that number (negative, for groups) below."}
        </p>
      </div>
      <FloatingInput
        label={isBn ? "বট টোকেন" : "Bot Token"}
        type="password"
        value={form.telegram_bot_token}
        onChange={f("telegram_bot_token")}
        placeholder={settings.has_telegram_bot_token ? (isBn ? "সংরক্ষিত আছে — পরিবর্তন করতে নতুনটি লিখুন" : "Already saved — enter a new one to change") : "123456789:AAExample-BotToken"}
      />
      <FloatingInput
        label={isBn ? "গ্রুপ চ্যাট আইডি" : "Group Chat ID"}
        value={form.telegram_chat_id}
        onChange={f("telegram_chat_id")}
        placeholder="-1001234567890"
      />
      <p className="text-xs text-muted">
        {isBn
          ? "কনফিগার করা থাকলে, নতুন অর্ডার, বাতিল ও ডেলিভারি হওয়া অর্ডারের নোটিফিকেশন ইমেইলের পাশাপাশি এই গ্রুপেও পাঠানো হবে।"
          : "Once configured, new-order, cancelled, and delivered notifications will be sent to this group alongside the existing admin emails."}
      </p>

      <div className="pt-2 border-t border-border">
        <FloatingInput
          label={isBn ? "কুরিয়ার ওয়েবহুক গ্রুপ চ্যাট আইডি" : "Courier Webhook Group Chat ID"}
          value={form.telegram_courier_chat_id}
          onChange={f("telegram_courier_chat_id")}
          placeholder="-1009876543210"
        />
        <p className="text-xs text-muted mt-1.5">
          {isBn
            ? "ঐচ্ছিক — একই বটকে একটি দ্বিতীয় গ্রুপে যোগ করুন এবং এখানে তার চ্যাট আইডি দিন। Pathao/Steadfast-এর প্রতিটি ওয়েবহুক ইভেন্ট (অনেক বেশি ঘন ঘন) আলাদাভাবে এই গ্রুপে পাঠানো হবে, উপরের মূল গ্রুপে নয়।"
            : "Optional — add the same bot to a second group and enter its chat ID here. Every Pathao/Steadfast webhook event (far more frequent) goes to this group separately, not the main one above."}
        </p>
      </div>

      <button onClick={handleSave} disabled={isLoading || !form.telegram_chat_id} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── AI Support panel ─────────────────────────────────────────────────────────────
function AISupportPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    gemini_api_key: "",
    gemini_model:   settings.gemini_model ?? "gemini-3.6-flash",
    ai_ordering_enabled: settings.ai_ordering_enabled ?? false,
  });

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      gemini_api_key: "",
      gemini_model:   settings.gemini_model ?? "gemini-3.6-flash",
      ai_ordering_enabled: settings.ai_ordering_enabled ?? false,
    });
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: "gemini_api_key" | "gemini_model") =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dirtyRef.current = true;
      setForm(p => ({ ...p, [key]: e.target.value }));
    };

  const handleSave = async () => {
    try {
      await update({
        ...(form.gemini_api_key ? { gemini_api_key: form.gemini_api_key } : {}),
        gemini_model: form.gemini_model,
        ai_ordering_enabled: form.ai_ordering_enabled,
      }).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-800 rounded-xl p-3 text-xs text-muted space-y-1.5 leading-relaxed">
        <p className="font-semibold text-amber-700 dark:text-amber-400">
          {isBn ? "সেটআপ করবেন যেভাবে" : "How to set this up"}
        </p>
        <p>
          {isBn
            ? "১. aistudio.google.com এ যান, লগইন করুন এবং একটি বিনামূল্যের API কী তৈরি করুন।"
            : "1. Go to aistudio.google.com, sign in, and create a free API key."}
        </p>
        <p>
          {isBn
            ? "২. কী-টি এখানে বসিয়ে সংরক্ষণ করুন। কনফিগার করা থাকলে, স্টোরফ্রন্টে গ্রাহকরা পণ্য, মূল্য, ছাড়, ডেলিভারি চার্জ, রেফারেল ও ক্যাশব্যাক সম্পর্কে একটি চ্যাট সহায়ক থেকে সাহায্য নিতে পারবেন।"
            : "2. Paste the key here and save. Once configured, customers get a chat assistant on the storefront that can answer questions about products, prices, discounts, delivery charges, referrals, and cashback — using your live data."}
        </p>
      </div>
      <FloatingInput
        label={isBn ? "Gemini এপিআই কী" : "Gemini API Key"}
        type="password"
        value={form.gemini_api_key}
        onChange={f("gemini_api_key")}
        placeholder={settings.has_gemini_api_key ? (isBn ? "সংরক্ষিত আছে — পরিবর্তন করতে নতুনটি লিখুন" : "Already saved — enter a new one to change") : "AIzaSy..."}
      />
      <FloatingInput
        label={isBn ? "মডেল নাম" : "Model Name"}
        value={form.gemini_model}
        onChange={f("gemini_model")}
        placeholder="gemini-3.6-flash"
      />
      <p className="text-xs text-muted">
        {isBn
          ? "মডেলের নাম পরিবর্তনযোগ্য রাখা হয়েছে যাতে Google নতুন ফ্রি-টিয়ার মডেল প্রকাশ করলে কোড পরিবর্তন ছাড়াই আপডেট করা যায়।"
          : "The model name is kept editable so it can be updated without a code change whenever Google releases a newer free-tier model."}
      </p>

      <div className="border-t border-border pt-4">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <div
            onClick={() => { dirtyRef.current = true; setForm(p => ({ ...p, ai_ordering_enabled: !p.ai_ordering_enabled })); }}
            className={`mt-0.5 w-10 h-5 rounded-full transition-colors relative shrink-0 ${form.ai_ordering_enabled ? "bg-amber-600" : "bg-surface-alt"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.ai_ordering_enabled ? "translate-x-5" : ""}`} />
          </div>
          <div>
            <span className="text-sm font-medium text-muted">{isBn ? "চ্যাট থেকে অর্ডার করার সুবিধা" : "Allow ordering through chat"}</span>
            <p className="text-xs text-muted mt-0.5">
              {isBn
                ? "চালু থাকলে, গ্রাহকরা চ্যাট করেই বাস্তব অর্ডার (ক্যাশ অন ডেলিভারি) দিতে পারবেন — একাধিক পণ্যও একসাথে। স্টক তৎক্ষণাৎ কমে যাবে ও অন্যান্য অর্ডারের মতো পেন্ডিং অবস্থায় থাকবে, স্টাফের অনুমোদনের অপেক্ষায়। বাই ডিফল্ট বন্ধ থাকে।"
                : "When on, customers can place real Cash-on-Delivery orders — including multiple products at once — directly in chat. Stock deducts immediately and the order lands as PENDING, awaiting staff confirmation like any other order. Off by default."}
            </p>
          </div>
        </label>
      </div>

      <button onClick={handleSave} disabled={isLoading || !form.gemini_model} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── WhatsApp panel ──────────────────────────────────────────────────────────────
function WhatsAppPanel({ settings, isBn }: { settings: SiteSettings; isBn: boolean }) {
  const [form, setForm] = useState({
    whatsapp_phone_number_id:     settings.whatsapp_phone_number_id ?? "",
    whatsapp_business_account_id: settings.whatsapp_business_account_id ?? "",
    whatsapp_access_token:        "",
    whatsapp_app_secret:          "",
    whatsapp_verify_token:        settings.whatsapp_verify_token ?? "",
    whatsapp_enabled:             settings.whatsapp_enabled ?? false,
  });

  const dirtyRef = useRef(false);

  useEffect(() => {
    if (dirtyRef.current) return;
    setForm({
      whatsapp_phone_number_id:     settings.whatsapp_phone_number_id ?? "",
      whatsapp_business_account_id: settings.whatsapp_business_account_id ?? "",
      whatsapp_access_token:        "",
      whatsapp_app_secret:          "",
      whatsapp_verify_token:        settings.whatsapp_verify_token ?? "",
      whatsapp_enabled:             settings.whatsapp_enabled ?? false,
    });
  }, [settings]);

  const [update, { isLoading }] = useUpdateSiteSettingsMutation();

  const f = (key: "whatsapp_phone_number_id" | "whatsapp_business_account_id" | "whatsapp_access_token" | "whatsapp_app_secret" | "whatsapp_verify_token") =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dirtyRef.current = true;
      setForm(p => ({ ...p, [key]: e.target.value }));
    };

  const callbackUrl = typeof window !== "undefined"
    ? `${process.env.NEXT_PUBLIC_API_URL}/api/whatsapp/webhook/`
    : "";

  const handleSave = async () => {
    try {
      await update({
        whatsapp_phone_number_id: form.whatsapp_phone_number_id,
        whatsapp_business_account_id: form.whatsapp_business_account_id,
        ...(form.whatsapp_access_token ? { whatsapp_access_token: form.whatsapp_access_token } : {}),
        ...(form.whatsapp_app_secret ? { whatsapp_app_secret: form.whatsapp_app_secret } : {}),
        whatsapp_verify_token: form.whatsapp_verify_token,
        whatsapp_enabled: form.whatsapp_enabled,
      }).unwrap();
      dirtyRef.current = false;
      toast.success(isBn ? "সংরক্ষিত হয়েছে" : "Saved");
    } catch {
      toast.error(isBn ? "ব্যর্থ হয়েছে" : "Failed to save");
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 dark:bg-amber-900/30 border border-amber-100 dark:border-amber-800 rounded-xl p-3 text-xs text-muted space-y-1.5 leading-relaxed">
        <p className="font-semibold text-amber-700 dark:text-amber-400">
          {isBn ? "সেটআপ করবেন যেভাবে" : "How to set this up"}
        </p>
        <p>
          {isBn
            ? "১. developers.facebook.com এ একটি Meta App তৈরি করুন এবং তাতে WhatsApp যোগ করুন।"
            : "1. Create a Meta App at developers.facebook.com and add the WhatsApp product to it."}
        </p>
        <p>
          {isBn
            ? "২. WhatsApp → API Setup পেজ থেকে Phone Number ID, WhatsApp Business Account ID এবং একটি এক্সেস টোকেন সংগ্রহ করুন।"
            : "2. Grab the Phone Number ID, WhatsApp Business Account ID, and an access token from the WhatsApp → API Setup page."}
        </p>
        <p>
          {isBn
            ? "৩. App Settings → Basic থেকে App Secret সংগ্রহ করুন।"
            : "3. Get the App Secret from App Settings → Basic."}
        </p>
        <p>
          {isBn
            ? "৪. নিচের Callback URL এবং Verify Token মেটার Webhooks কনফিগারেশনে বসান।"
            : "4. Paste the Callback URL and Verify Token below into Meta's Webhooks configuration."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FloatingInput
          label={isBn ? "ফোন নম্বর আইডি" : "Phone Number ID"}
          value={form.whatsapp_phone_number_id}
          onChange={f("whatsapp_phone_number_id")}
        />
        <FloatingInput
          label={isBn ? "বিজনেস অ্যাকাউন্ট আইডি" : "WhatsApp Business Account ID"}
          value={form.whatsapp_business_account_id}
          onChange={f("whatsapp_business_account_id")}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FloatingInput
          label={isBn ? "এক্সেস টোকেন" : "Access Token"}
          type="password"
          value={form.whatsapp_access_token}
          onChange={f("whatsapp_access_token")}
          placeholder={settings.has_whatsapp_access_token ? (isBn ? "সংরক্ষিত আছে — পরিবর্তন করতে নতুনটি লিখুন" : "Already saved — enter a new one to change") : "EAAU..."}
        />
        <FloatingInput
          label={isBn ? "অ্যাপ সিক্রেট" : "App Secret"}
          type="password"
          value={form.whatsapp_app_secret}
          onChange={f("whatsapp_app_secret")}
          placeholder={settings.has_whatsapp_app_secret ? (isBn ? "সংরক্ষিত আছে — পরিবর্তন করতে নতুনটি লিখুন" : "Already saved — enter a new one to change") : ""}
        />
      </div>
      <FloatingInput
        label={isBn ? "ভেরিফাই টোকেন (আপনি নিজে বানান)" : "Verify Token (you invent this)"}
        value={form.whatsapp_verify_token}
        onChange={f("whatsapp_verify_token")}
        placeholder="pujarighar_whatsapp_2026"
      />

      <div className="bg-surface-alt border border-border rounded-xl p-3 space-y-1">
        <p className="text-xs font-semibold text-muted">{isBn ? "কলব্যাক ইউআরএল" : "Callback URL"}</p>
        <p className="text-xs font-mono text-muted break-all">{callbackUrl}</p>
      </div>

      <div className="border-t border-border pt-4">
        <label className="flex items-start gap-3 cursor-pointer select-none">
          <div
            onClick={() => { dirtyRef.current = true; setForm(p => ({ ...p, whatsapp_enabled: !p.whatsapp_enabled })); }}
            className={`mt-0.5 w-10 h-5 rounded-full transition-colors relative shrink-0 ${form.whatsapp_enabled ? "bg-amber-600" : "bg-surface-alt"}`}
          >
            <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.whatsapp_enabled ? "translate-x-5" : ""}`} />
          </div>
          <div>
            <span className="text-sm font-medium text-muted">{isBn ? "হোয়াটসঅ্যাপ অটো-রিপ্লাই সক্রিয়" : "WhatsApp auto-reply enabled"}</span>
            <p className="text-xs text-muted mt-0.5">
              {isBn
                ? "চালু থাকলে, গ্রাহকরা হোয়াটসঅ্যাপে মেসেজ পাঠালে ব্রাহ্মণ AI স্বয়ংক্রিয়ভাবে উত্তর দেবে — ওয়েবসাইট চ্যাটের মতোই।"
                : "When on, ব্রাহ্মণ AI automatically replies to customer WhatsApp messages — same logic as the website chat widget."}
            </p>
          </div>
        </label>
      </div>

      <button onClick={handleSave} disabled={isLoading} className="btn-primary">
        {isLoading ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...") : (isBn ? "সংরক্ষণ করুন" : "Save Changes")}
      </button>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const locale = useLocale();
  const isBn = locale === "bn";
  const [sectionFilters, setSectionFilters] = useUrlFilters({ section: "general" as SectionId });
  const active = sectionFilters.section;
  const setActive = (id: SectionId) => setSectionFilters({ section: id });

  const { data: settings, isLoading } = useGetSiteSettingsQuery();

  const activeMenu = MENU.find(m => m.id === active)!;

  return (
    <div className="max-w-7xl mx-auto px-4 py-3">
      <PageHeader
        title={isBn ? "সেটিং" : "Settings"}
        description={isBn ? "সিস্টেম কনফিগারেশন ও পছন্দ পরিচালনা করুন" : "Manage system configuration and preferences"}
      />

      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4">
        {/* Left menu */}
        <div className="bg-surface rounded-xl border border-border shadow-sm p-2 h-fit md:sticky md:top-20">
          <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {MENU.map(item => (
              <button
                key={item.id}
                onClick={() => setActive(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm text-left transition-colors shrink-0 whitespace-nowrap ${
                  active === item.id
                    ? "bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-semibold"
                    : "text-muted hover:bg-surface-alt hover:text-body"
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                {isBn ? item.label_bn : item.label_en}
              </button>
            ))}
          </nav>
        </div>

        {/* Right content */}
        <div className="bg-surface rounded-xl border border-border shadow-sm p-5">
          <h2 className="font-semibold text-muted mb-5 pb-3 border-b border-border">
            {isBn ? activeMenu.label_bn : activeMenu.label_en}
          </h2>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-12 bg-surface-alt rounded-xl animate-pulse" />)}
            </div>
          ) : settings ? (
            <>
              {active === "general"  && <GeneralPanel  settings={settings} isBn={isBn} />}
              {active === "invoice"  && <InvoicePanel  settings={settings} isBn={isBn} />}
              {active === "mail"     && <MailPanel     settings={settings} isBn={isBn} />}
              {active === "referral" && <ReferralPanel settings={settings} isBn={isBn} />}
              {active === "first_order" && <FirstOrderDiscountPanel settings={settings} isBn={isBn} />}
              {active === "payment_methods" && <PaymentMethodsPanel isBn={isBn} />}
              {active === "telegram" && <TelegramPanel settings={settings} isBn={isBn} />}
              {active === "ai_support" && <AISupportPanel settings={settings} isBn={isBn} />}
              {active === "whatsapp" && <WhatsAppPanel settings={settings} isBn={isBn} />}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
