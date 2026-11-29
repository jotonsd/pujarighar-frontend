"use client";
import { formatAmount } from "@/utils/format";
import { ShoppingCart } from "lucide-react";
import Image from "next/image";

import { useGetMeQuery } from "@/api/auth/authApi";
import {
  useCheckoutMutation,
  useGetCartQuery,
  usePreviewPromoCodeMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
  discountForPromo,
  promoErrorMessage,
  PromoPreview,
} from "@/api/cart/cartApi";
import { useGetDeliveryChargesQuery } from "@/api/deliveryCharges/deliveryChargesApi";
import { useGetSiteSettingsQuery } from "@/api/settings/settingsApi";
import { useGetPaymentMethodsQuery } from "@/api/paymentMethods/paymentMethodsApi";
import { useHasActiveWebsitePromoQuery } from "@/api/promoCodes/promoCodesApi";
import { useGuestCheckoutMutation } from "@/api/guest/guestApi";
import {
  useCreateShippingAddressMutation,
  useListShippingAddressesQuery,
} from "@/api/shipping/shippingApi";
import { FloatingInput, FloatingTextarea } from "@/components/ui/forms";
import { CartSkeleton } from "@/components/ui/skeletons";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";
import { useGuestCartStore } from "@/store/guestCartStore";
import { toast } from "@/store/toastStore";
import { formatNumber } from "@/utils/format";
import { trackEvent } from "@/utils/gtag";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import DeliveryPartners from "./DeliveryPartners";

type PaymentMethod = "COD" | "SSLCOMMERZ" | "BKASH" | "NAGAD" | "STRIPE";

const METHOD_ICON: Record<PaymentMethod, string> = {
  COD: "💵",
  SSLCOMMERZ: "💳",
  BKASH: "📱",
  NAGAD: "📱",
  STRIPE: "💳",
};

type GuestForm = {
  name_bn: string;
  phone: string;
  address_bn: string;
  district: string;
  thana: string;
  post_code: string;
  notes_bn: string;
  email: string;
};

type NewAddressForm = {
  label: string;
  full_name_bn: string;
  phone: string;
  address_bn: string;
  district: string;
  thana: string;
  post_code: string;
};

const BLANK_ADDR: NewAddressForm = {
  label: "",
  full_name_bn: "",
  phone: "",
  address_bn: "",
  district: "",
  thana: "",
  post_code: "",
};

function FreeDeliveryNudge({ subtotal, locale }: { subtotal: number; locale: string }) {
  const { data: settings } = useGetSiteSettingsQuery();
  const threshold = parseFloat(settings?.free_delivery_min_subtotal ?? "0");
  if (!threshold || threshold <= 0 || subtotal >= threshold) return null;
  const remaining = threshold - subtotal;
  return (
    <div className="text-xs font-bold bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400 border border-green-100 dark:border-green-800 rounded-lg px-3 py-2">
      {locale === "bn"
        ? `আরও ৳${formatNumber(remaining, locale)} কিনলে ফ্রি ডেলিভারি পাবেন!`
        : `Add ৳${formatNumber(remaining, locale)} more to get free delivery!`}
    </div>
  );
}

function AddAddressModal({
  locale,
  onCreate,
  creating,
  onClose,
}: {
  locale: string;
  onCreate: (data: NewAddressForm) => Promise<void>;
  creating: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState<NewAddressForm>(BLANK_ADDR);
  const f =
    (k: keyof NewAddressForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onCreate(form);
      onClose();
    } catch {
      /* toast shown by caller */
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md p-6 space-y-3">
        <h2 className="text-lg font-bold text-body">
          {locale === "bn" ? "নতুন ঠিকানা যোগ করুন" : "Add New Address"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FloatingInput
              label={locale === "bn" ? "পূর্ণ নাম *" : "Full Name *"}
              required
              value={form.full_name_bn}
              onChange={f("full_name_bn")}
            />
            <FloatingInput
              label={locale === "bn" ? "ফোন *" : "Phone *"}
              required
              value={form.phone}
              onChange={f("phone")}
              placeholder="01XXXXXXXXX"
            />
          </div>
          <FloatingTextarea
            label={locale === "bn" ? "ঠিকানা *" : "Address *"}
            required
            value={form.address_bn}
            onChange={f("address_bn")}
            rows={2}
          />
          <div className="grid grid-cols-3 gap-3">
            <FloatingInput
              label={locale === "bn" ? "জেলা" : "District"}
              value={form.district}
              onChange={f("district")}
            />
            <FloatingInput
              label={locale === "bn" ? "থানা" : "Thana"}
              value={form.thana}
              onChange={f("thana")}
            />
            <FloatingInput
              label={locale === "bn" ? "পোস্ট কোড" : "Post Code"}
              value={form.post_code}
              onChange={f("post_code")}
            />
          </div>
          <FloatingInput
            label={
              locale === "bn"
                ? "লেবেল (যেমন: বাড়ি, অফিস)"
                : "Label (e.g. Home, Office)"
            }
            value={form.label}
            onChange={f("label")}
          />
          <div className="flex gap-3 pt-1">
            <button
              type="submit"
              disabled={creating}
              className="btn-primary flex-1"
            >
              {creating
                ? locale === "bn"
                  ? "সংরক্ষণ..."
                  : "Saving..."
                : locale === "bn"
                  ? "সংরক্ষণ করুন"
                  : "Save Address"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              {locale === "bn" ? "বাতিল" : "Cancel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RemoveConfirmModal({
  locale,
  productName,
  onConfirm,
  onCancel,
}: {
  locale: string;
  productName: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const isBn = locale === "bn";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-base font-bold text-body">
          {isBn ? "কার্ট থেকে সরাবেন?" : "Remove from cart?"}
        </h2>
        <p className="text-sm text-muted">
          <span className="font-medium text-muted">{productName}</span>
          {isBn
            ? " কার্ট থেকে সরিয়ে দেওয়া হবে।"
            : " will be removed from your cart."}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            className="flex-1 bg-red-500 hover:bg-red-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
          >
            {isBn ? "হ্যাঁ, সরান" : "Yes, Remove"}
          </button>
          <button onClick={onCancel} className="flex-1 btn-secondary">
            {isBn ? "বাতিল" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentMethodModal({
  locale,
  onSelect,
  onCancel,
}: {
  locale: string;
  onSelect: (method: PaymentMethod) => void;
  onCancel: () => void;
}) {
  const { data: methods, isLoading } = useGetPaymentMethodsQuery();
  const enabled = (methods ?? []).filter(m => m.is_enabled);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-sm p-6 space-y-4">
        <h2 className="text-lg font-bold text-body">
          {locale === "bn"
            ? "পেমেন্ট পদ্ধতি বেছে নিন"
            : "Choose Payment Method"}
        </h2>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2].map(i => <div key={i} className="h-16 bg-surface-alt rounded-xl animate-pulse" />)}
          </div>
        ) : (
          enabled.map(m => (
            <button
              key={m.code}
              onClick={() => onSelect(m.code as PaymentMethod)}
              className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border hover:border-amber-400 dark:hover:border-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors text-left"
            >
              {m.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.logo} alt={m.name_en} className="w-10 h-10 object-contain shrink-0" />
              ) : (
                <span className="text-3xl">{METHOD_ICON[m.code as PaymentMethod] ?? "💳"}</span>
              )}
              <div>
                <p className="font-semibold text-body">
                  {locale === "bn" ? m.name_bn : m.name_en}
                </p>
                <p className="text-xs text-muted">
                  {m.code === "COD"
                    ? (locale === "bn" ? "ডেলিভারির সময় পেমেন্ট করুন" : "Pay when your order arrives")
                    : (locale === "bn" ? "এখনই পেমেন্ট করুন" : "Pay now")}
                  {m.charge_type !== "NONE" && (
                    <>
                      {" — "}
                      {locale === "bn" ? "গেটওয়ে চার্জ প্রযোজ্য" : "gateway charge applies"}
                      {m.charge_type === "PERCENT" ? ` (${m.charge_value}%)` : ` (৳${m.charge_value})`}
                    </>
                  )}
                </p>
              </div>
            </button>
          ))
        )}

        <button
          onClick={onCancel}
          className="w-full text-sm text-muted hover:text-muted pt-1"
        >
          {locale === "bn" ? "বাতিল" : "Cancel"}
        </button>
      </div>
    </div>
  );
}

function ConfirmModal({
  locale,
  lines,
  subtotal,
  discount,
  deliveryCharge,
  deliveryAmount,
  cashbackUsed,
  grandTotal,
  paymentMethod,
  onConfirm,
  onCancel,
  loading,
}: {
  locale: string;
  lines: { label: string; qty: number; price: string }[];
  subtotal: string;
  discount: number;
  deliveryCharge: string;
  deliveryAmount: number;
  cashbackUsed: number;
  // Raw, pre-gateway-charge total — ConfirmModal adds the selected
  // method's charge itself (from the same public payment-methods list
  // PaymentMethodModal uses) so the customer sees exactly what they'll
  // actually be charged, matching CheckoutService.checkout's server-side
  // math (percent-of-total, then ceiled to a whole Taka).
  grandTotal: number;
  paymentMethod: PaymentMethod;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const { data: methods } = useGetPaymentMethodsQuery();
  const method = methods?.find(m => m.code === paymentMethod);
  const rawCharge = method && method.charge_type !== "NONE"
    ? (method.charge_type === "PERCENT"
        ? (grandTotal * parseFloat(method.charge_value)) / 100
        : parseFloat(method.charge_value))
    : 0;
  // Ceil the total to a whole Taka and fold the rounding delta into the
  // displayed charge itself — same "absorb it into gateway_charge_amount"
  // approach CheckoutService.checkout uses server-side, so this line and
  // the Grand Total below always add up exactly, never off by a poisha.
  const finalTotal = paymentMethod === "COD" ? grandTotal : Math.ceil(grandTotal + rawCharge);
  const gatewayCharge = paymentMethod === "COD" ? 0 : finalTotal - grandTotal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
        <h2 className="text-lg font-bold text-body">
          {locale === "bn" ? "অর্ডার নিশ্চিত করুন" : "Confirm Your Order"}
        </h2>

        <div className="divide-y divide-border max-h-56 overflow-y-auto">
          {lines.map((l, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-2 text-sm"
            >
              <span className="text-muted flex-1 truncate pr-2">
                {l.label}
              </span>
              <span className="text-muted text-xs font-bold mr-3">
                ×{formatNumber(l.qty, locale)}
              </span>
              <span className="font-bold text-body">{l.price}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 border-t border-border pt-2">
          <div className="flex items-center justify-between text-sm text-muted">
            <span>{locale === "bn" ? "সাবটোটাল" : "Subtotal"}</span>
            <span className="font-bold">{subtotal}</span>
          </div>
          {discount > 0 && (
            <div className="flex items-center justify-between text-sm text-green-600">
              <span>{locale === "bn" ? "ছাড়" : "Discount"}</span>
              <span className="font-bold">
                − {formatAmount(discount, locale)}
              </span>
            </div>
          )}
          {deliveryAmount > 0 && (
            <div className="flex items-center justify-between text-sm text-muted">
              <span>
                {locale === "bn" ? "ডেলিভারি চার্জ" : "Delivery Charge"}
              </span>
              <span className="font-bold">{deliveryCharge}</span>
            </div>
          )}
          {cashbackUsed > 0 && (
            <div className="flex items-center justify-between text-sm text-purple-600">
              <span>
                {locale === "bn" ? "ক্যাশব্যাক ব্যবহার" : "Cashback Used"}
              </span>
              <span className="font-bold">
                − {formatAmount(cashbackUsed, locale)}
              </span>
            </div>
          )}
          {gatewayCharge > 0 && (
            <div className="flex items-center justify-between text-sm text-muted">
              <span>
                {locale === "bn" ? "গেটওয়ে চার্জ" : "Gateway Charge"}
              </span>
              <span className="font-bold">{formatAmount(gatewayCharge, locale)}</span>
            </div>
          )}
          <div className="flex items-center justify-between font-bold text-base border-t border-border pt-1.5">
            <span className="text-body">
              {locale === "bn" ? "সর্বমোট" : "Grand Total"}
            </span>
            <span className="text-amber-700">{formatAmount(finalTotal, locale)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-amber-50 rounded-lg px-3 py-2 text-sm">
          {method?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={method.logo} alt={method.name_en} className="w-6 h-6 object-contain shrink-0" />
          ) : (
            <span>{METHOD_ICON[paymentMethod] ?? "💳"}</span>
          )}
          <span className="text-muted">
            {method ? (locale === "bn" ? method.name_bn : method.name_en) : paymentMethod}
          </span>
        </div>

        {paymentMethod === "COD" ? (
          <p className="text-xs text-muted">
            {locale === "bn"
              ? "অর্ডারটি অ্যাডমিন কর্তৃক নিশ্চিত করার পর প্রসেস করা হবে।"
              : "Your order will be processed after admin confirmation."}
          </p>
        ) : (
          <p className="text-xs text-green-600">
            {locale === "bn"
              ? "পেমেন্ট সফল হলে অর্ডারটি স্বয়ংক্রিয়ভাবে নিশ্চিত হবে।"
              : "Your order will be auto-confirmed upon successful payment."}
          </p>
        )}

        <div className="flex gap-3">
          <button
            onClick={onConfirm}
            disabled={loading}
            className="btn-primary flex-1"
          >
            {loading
              ? locale === "bn"
                ? "প্রক্রিয়াকরণ..."
                : "Processing..."
              : locale === "bn"
                ? "হ্যাঁ, অর্ডার দিন"
                : "Yes, Place Order"}
          </button>
          <button
            onClick={onCancel}
            disabled={loading}
            className="btn-secondary flex-1"
          >
            {locale === "bn" ? "পিছনে যান" : "Go Back"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CartClient({ offerBanners }: { offerBanners?: import("react").ReactNode }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();

  const { isAuthenticated } = useAuthStore();
  const setItemCount = useCartStore(s => s.setItemCount);

  const guestItems = useGuestCartStore(s => s.items);
  const guestRemove = useGuestCartStore(s => s.removeItem);
  const guestUpdateQty = useGuestCartStore(s => s.updateQty);
  const guestClear = useGuestCartStore(s => s.clear);
  const guestSubtotal = useGuestCartStore(s => s.subtotal);
  const guestDiscountAmount = useGuestCartStore(s => s.discountAmount);
  // Only nudge guests toward logging in when there's actually a promo
  // they'd be able to use — no point advertising a feature with nothing
  // behind it right now.
  const { data: hasActiveWebsitePromo } = useHasActiveWebsitePromoQuery(undefined, {
    skip: isAuthenticated,
  });

  const { data: cart, isLoading } = useGetCartQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [removeItem] = useRemoveCartItemMutation();
  const [updateItem] = useUpdateCartItemMutation();
  const [checkout, { isLoading: checkingOut }] = useCheckoutMutation();
  const [guestCheckout, { isLoading: submitting }] = useGuestCheckoutMutation();

  // Registered customers only — see promoErrorMessage/discountForPromo in
  // cartApi.ts. Guest checkout never supports promo codes.
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<PromoPreview | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [previewPromoCode, { isLoading: checkingPromo }] = usePreviewPromoCodeMutation();

  const { data: addresses = [] } = useListShippingAddressesQuery(undefined, {
    skip: !isAuthenticated,
  });
  const [createAddress, { isLoading: creatingAddress }] =
    useCreateShippingAddressMutation();

  useEffect(() => {
    if (cart) setItemCount(cart.item_count);
  }, [cart, setItemCount]);

  useEffect(() => {
    if (isAuthenticated) {
      if (!cart) return;
      trackEvent("view_cart", {
        currency: "BDT",
        value: Number(cart.subtotal),
        items: cart.items.map(i => ({
          item_id: i.variant ?? i.product,
          item_name: i.product_name_en || i.product_name_bn,
          price: Number(i.unit_price),
          quantity: Number(i.quantity),
        })),
      });
    } else {
      if (guestItems.length === 0) return;
      trackEvent("view_cart", {
        currency: "BDT",
        value: guestItems.reduce((sum, i) => sum + Number(i.unit_price) * i.quantity, 0),
        items: guestItems.map(i => ({
          item_id: i.variant_id ?? i.product_id,
          item_name: i.name_en || i.name_bn,
          price: Number(i.unit_price),
          quantity: i.quantity,
        })),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, cart?.id, guestItems.length]);

  const [form, setForm] = useState<GuestForm>({
    name_bn: "",
    phone: "",
    address_bn: "",
    district: "",
    thana: "",
    post_code: "",
    notes_bn: "",
    email: "",
  });
  const [orderSuccess, setOrderSuccess] = useState<{
    number: string;
    phone: string;
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<{
    id: string;
    name: string;
    isGuest: boolean;
    variantId?: string;
  } | null>(null);
  const [showAddAddressModal, setShowAddAddressModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
    null,
  );
  const [deliveryZone, setDeliveryZone] = useState<"inside" | "outside">(
    "inside",
  );
  // Approximate — sum of each product's declared weight * quantity, minus
  // any free_delivery item's weight (its own weight shouldn't inflate the
  // bracket DeliveryCharge.charge_for() looks up — see
  // CheckoutService._chargeable_weight for the server-side equivalent).
  // Server computes this for the authenticated cart; guest cart has no
  // server round trip until checkout, so it's summed client-side from the
  // same per-item weight_kg/free_delivery the product pages/cards already
  // attach to guestAddItem.
  const cartWeightKg = isAuthenticated
    ? cart?.weight_kg ?? "0"
    : String(
        guestItems.reduce(
          (sum, i) => sum + (i.free_delivery ? 0 : (Number(i.weight_kg) || 0) * i.quantity),
          0,
        ),
      );
  const { data: deliveryRates } = useGetDeliveryChargesQuery({ weight: cartWeightKg });
  // Weight-aware quote when available (matches what checkout will actually
  // charge), falling back to the flat rate if the backend hasn't computed
  // one yet (e.g. still loading) or weight tiers aren't configured.
  const insideCharge  = deliveryRates?.inside_dhaka_for_weight  ?? deliveryRates?.inside_dhaka  ?? "0";
  const outsideCharge = deliveryRates?.outside_dhaka_for_weight ?? deliveryRates?.outside_dhaka ?? "0";
  const { data: me } = useGetMeQuery(undefined, { skip: !isAuthenticated });
  const { data: siteSettings } = useGetSiteSettingsQuery();
  const freeDeliveryThreshold = parseFloat(siteSettings?.free_delivery_min_subtotal ?? "0");
  // A 0kg cartWeightKg above doesn't guarantee the quote comes back ৳0 —
  // DeliveryCharge's configured tiers can have a nonzero base bracket — so
  // "every line is free_delivery" needs its own explicit check here, same
  // as CheckoutService._all_free_delivery server-side.
  const allFreeDelivery = isAuthenticated
    ? cart?.all_free_delivery ?? false
    : guestItems.length > 0 && guestItems.every(i => i.free_delivery);
  // The actual charge for the selected zone, zeroed out once subtotal
  // clears the free-delivery threshold — mirrors CheckoutService.checkout /
  // GuestCheckoutService.checkout's identical override server-side, so this
  // pre-checkout summary matches what the order will actually be charged.
  const deliveryChargeFor = (subtotal: number): number => {
    if (allFreeDelivery) return 0;
    const raw = parseFloat(deliveryZone === "inside" ? insideCharge : outsideCharge);
    if (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) return 0;
    return raw;
  };

  // Auto-select default address when addresses load
  useEffect(() => {
    if (addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find(a => a.is_default) ?? addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses]);

  const openCheckoutFlow = () => {
    trackEvent("begin_checkout", {
      currency: "BDT",
      value: Number(cart?.subtotal ?? 0),
      items: (cart?.items ?? []).map(i => ({
        item_id: i.variant ?? i.product,
        item_name: i.product_name_en || i.product_name_bn,
        price: Number(i.unit_price),
        quantity: Number(i.quantity),
      })),
    });
    setShowPaymentModal(true);
  };

  const handleCreateAddress = async (data: NewAddressForm) => {
    const newAddr = await createAddress(data).unwrap();
    setSelectedAddressId(newAddr.id);
    toast.success(locale === "bn" ? "ঠিকানা সংরক্ষণ হয়েছে" : "Address saved");
  };

  const handlePaymentSelect = (method: PaymentMethod) => {
    trackEvent("add_payment_info", { payment_type: method });
    setPaymentMethod(method);
    setShowPaymentModal(false);
    setShowConfirm(true);
  };

  const handleApplyPromo = async () => {
    const code = promoInput.trim();
    if (!code) return;
    setPromoError(null);
    try {
      const promo = await previewPromoCode({ code }).unwrap();
      setAppliedPromo(promo);
      toast.success(locale === "bn" ? "প্রোমো কোড প্রয়োগ হয়েছে" : "Promo code applied");
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(promoErrorMessage(err, locale === "bn"));
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError(null);
  };

  const handleCheckout = async () => {
    try {
      const result = await checkout({
        payment_method: paymentMethod,
        shipping_address_id: selectedAddressId ?? undefined,
        delivery_zone: deliveryZone,
        promo_code: appliedPromo?.code,
      }).unwrap();
      // Online payment — no order exists yet (see cartApi.checkout's
      // comment), so there's nothing to clear or navigate to here. If the
      // customer backs out of the gateway without paying, their cart is
      // exactly as it was; clearing it now would lose it for nothing.
      if (result.gateway_url) {
        setShowConfirm(false);
        window.location.href = result.gateway_url;
        return;
      }
      trackEvent("purchase", {
        transaction_id: result.id,
        currency: "BDT",
        value: Number(cart?.subtotal ?? 0) - Number(cart?.discount_amount ?? 0),
        items: (cart?.items ?? []).map(i => ({
          item_id: i.variant ?? i.product,
          item_name: i.product_name_en || i.product_name_bn,
          price: Number(i.unit_price),
          quantity: Number(i.quantity),
        })),
      });
      setItemCount(0);
      setShowConfirm(false);
      toast.success(t("cart.orderPlaced"));
      router.push(`/${locale}/orders/${result.id}`);
    } catch {
      toast.error(locale === "bn" ? "চেকআউট ব্যর্থ হয়েছে" : "Checkout failed");
    }
  };

  const handleGuestCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    trackEvent("begin_checkout", {
      currency: "BDT",
      value: guestItems.reduce((sum, i) => sum + Number(i.unit_price) * i.quantity, 0),
      items: guestItems.map(i => ({
        item_id: i.variant_id ?? i.product_id,
        item_name: i.name_en || i.name_bn,
        price: Number(i.unit_price),
        quantity: i.quantity,
      })),
    });
    setShowPaymentModal(true);
  };

  const confirmGuestCheckout = async () => {
    try {
      const result = await guestCheckout({
        items: guestItems.map(i => ({
          product_id: i.product_id,
          quantity: i.quantity.toFixed(3),
          ...(i.variant_id && { variant_id: i.variant_id }),
        })),
        ...form,
        payment_method: paymentMethod,
        delivery_zone: deliveryZone,
      }).unwrap();
      // Online payment — no order exists yet, so nothing to clear here;
      // see handleCheckout's identical comment above.
      if (result.gateway_url) {
        setShowConfirm(false);
        window.location.href = result.gateway_url;
        return;
      }
      trackEvent("purchase", {
        transaction_id: result.order_number,
        currency: "BDT",
        value: guestItems.reduce((sum, i) => sum + Number(i.unit_price) * i.quantity, 0),
        items: guestItems.map(i => ({
          item_id: i.variant_id ?? i.product_id,
          item_name: i.name_en || i.name_bn,
          price: Number(i.unit_price),
          quantity: i.quantity,
        })),
      });
      guestClear();
      setShowConfirm(false);
      setOrderSuccess({ number: result.order_number!, phone: form.phone });
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: { message_bn?: string } } }).data
        ?.error?.message_bn;
      toast.error(
        msg ??
          (locale === "bn" ? "অর্ডার দেওয়া যায়নি" : "Could not place order"),
      );
    }
  };

  if (orderSuccess) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="card space-y-3">
          <p className="text-5xl">✅</p>
          <h2 className="text-xl font-bold text-body">
            {locale === "bn"
              ? "অর্ডার সফলভাবে দেওয়া হয়েছে!"
              : "Order Placed Successfully!"}
          </h2>
          <p className="text-muted">
            {locale === "bn" ? "অর্ডার নম্বর:" : "Order Number:"}{" "}
            <strong className="text-amber-700">{orderSuccess.number}</strong>
          </p>
          <p className="text-muted text-sm">
            {locale === "bn"
              ? `আমরা শীঘ্রই ${orderSuccess.phone} নম্বরে যোগাযোগ করব।`
              : `We'll contact you at ${orderSuccess.phone} shortly.`}
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-2">
            <Link
              href={`/${locale}/track?order_number=${encodeURIComponent(orderSuccess.number)}&phone=${encodeURIComponent(orderSuccess.phone)}`}
              className="btn-primary"
            >
              {locale === "bn" ? "অর্ডার ট্র্যাক করুন" : "Track Order"}
            </Link>
            <Link href={`/${locale}/products`} className="btn-secondary">
              {locale === "bn" ? "কেনাকাটা চালিয়ে যান" : "Continue Shopping"}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    if (isLoading) {
      return (
        <div className="max-w-7xl mx-auto px-4 py-3">
          <CartSkeleton />
        </div>
      );
    }
    const items = cart?.items ?? [];
    const confirmLines = items.map(i => ({
      label: locale === "bn" ? i.product_name_bn : i.product_name_en,
      qty: Math.round(Number(i.quantity)),
      price: formatAmount(
        parseFloat(i.original_unit_price || i.unit_price) *
          parseFloat(i.quantity),
        locale,
        0,
      ),
    }));

    return (
      <div className="max-w-7xl mx-auto px-4 py-3">
        {offerBanners}
        {items.length === 0 ? (
          <div className="card text-center py-16 text-muted">
            <ShoppingCart className="w-10 h-10 mx-auto mb-4 text-muted" />
            <p>{t("cart.empty")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <div className="card divide-y divide-border p-0 overflow-hidden">
                {items.map(item => {
                  const name =
                    locale === "bn"
                      ? item.product_name_bn
                      : item.product_name_en;
                  const qty = Math.round(Number(item.quantity));
                  return (
                    <div key={item.id} className="px-4 py-3 space-y-2">
                      <div className="flex items-center gap-3">
                        {/* Image */}
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-amber-50 shrink-0 flex items-center justify-center">
                          {item.product_image ? (
                            <Image
                              src={item.product_image}
                              alt={name}
                              width={44}
                              height={44}
                              quality={70}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xl">
                              {item.is_package ? "🎁" : "🪔"}
                            </span>
                          )}
                        </div>
                        {/* Name + price */}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-body text-sm truncate">
                            {name}
                            {(item.variant_label_bn || item.variant_label_en) && (
                              <span className="ml-1.5 text-[11px] font-normal text-muted">
                                ({locale === "bn" ? (item.variant_label_bn || item.variant_label_en) : (item.variant_label_en || item.variant_label_bn)})
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted flex items-center gap-1">
                            {item.original_unit_price &&
                              parseFloat(item.original_unit_price) >
                                parseFloat(item.unit_price) && (
                                <span className="line-through">
                                  {formatAmount(
                                    item.original_unit_price,
                                    locale,
                                    0,
                                  )}
                                </span>
                              )}
                            <span
                              className={
                                item.original_unit_price &&
                                parseFloat(item.original_unit_price) >
                                  parseFloat(item.unit_price)
                                  ? "text-green-600 font-bold"
                                  : ""
                              }
                            >
                              {formatAmount(item.unit_price, locale, 0)}
                            </span>
                          </p>
                        </div>
                        {/* Qty stepper */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() =>
                              qty > 1
                                ? updateItem({
                                    itemId: item.id,
                                    quantity: String(qty - 1),
                                  })
                                : setRemoveTarget({
                                    id: item.id,
                                    name,
                                    isGuest: false,
                                  })
                            }
                            className="w-6 h-6 bg-amber-100 rounded text-amber-700 text-sm flex items-center justify-center hover:bg-amber-200"
                          >
                            −
                          </button>
                          <span className="text-sm font-bold w-7 text-center">
                            {formatNumber(qty, locale)}
                          </span>
                          <button
                            onClick={() =>
                              updateItem({
                                itemId: item.id,
                                quantity: String(qty + 1),
                              })
                            }
                            className="w-6 h-6 bg-amber-100 rounded text-amber-700 text-sm flex items-center justify-center hover:bg-amber-200"
                          >
                            +
                          </button>
                        </div>
                        {/* Total + remove */}
                        <div className="text-right shrink-0 w-20">
                          <p className="font-bold text-amber-700 text-sm">
                            {formatAmount(item.line_total, locale, 0)}
                          </p>
                          <button
                            onClick={() =>
                              setRemoveTarget({
                                id: item.id,
                                name,
                                isGuest: false,
                              })
                            }
                            className="text-xs text-red-400 hover:text-red-700"
                          >
                            {t("cart.remove")}
                          </button>
                        </div>
                      </div>
                      {/* Package items */}
                      {item.is_package && item.package_items?.length > 0 && (
                        <div
                          className="ml-15 pl-3 border-l-2 border-amber-100 space-y-0.5"
                          style={{ marginLeft: "60px" }}
                        >
                          {item.package_items.map((pi, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-xs text-muted"
                            >
                              <span className="flex items-center gap-1">
                                <span className="w-1 h-1 rounded-full bg-amber-300 shrink-0" />
                                {locale === "bn"
                                  ? pi.component_name_bn
                                  : pi.component_name_en}
                              </span>
                              <span>
                                ×
                                {formatNumber(
                                  Math.round(Number(pi.quantity) * qty),
                                  locale,
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="card h-fit space-y-4">
              {/* Delivery address — inline selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-muted text-sm">
                    {locale === "bn" ? "ডেলিভারি ঠিকানা" : "Delivery Address"}
                  </h3>
                  <button
                    onClick={() => setShowAddAddressModal(true)}
                    className="text-xs text-amber-700 hover:underline"
                  >
                    + {locale === "bn" ? "নতুন" : "Add New"}
                  </button>
                </div>

                {addresses.length === 0 ? (
                  <button
                    onClick={() => setShowAddAddressModal(true)}
                    className="w-full text-sm text-amber-700 border-2 border-dashed border-amber-200 rounded-xl py-3 hover:bg-amber-50 transition-colors"
                  >
                    + {locale === "bn" ? "ঠিকানা যোগ করুন" : "Add Address"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    {addresses.map(addr => (
                      <label
                        key={addr.id}
                        className={`flex items-start gap-2 p-3 rounded-xl border-2 cursor-pointer transition-colors ${
                          selectedAddressId === addr.id
                            ? "border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-900/20"
                            : "border-border hover:border-amber-200 dark:hover:border-amber-800"
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipping_addr"
                          className="mt-0.5 accent-amber-500"
                          checked={selectedAddressId === addr.id}
                          onChange={() => setSelectedAddressId(addr.id)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-body leading-tight">
                            {addr.full_name_bn}
                            {addr.label && (
                              <span className="text-muted text-xs ml-1">
                                · {addr.label}
                              </span>
                            )}
                            {addr.is_default && (
                              <span className="ml-1 text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 rounded-full">
                                {locale === "bn" ? "ডিফল্ট" : "Default"}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted truncate">
                            {addr.address_bn}
                          </p>
                          <p className="text-xs text-muted">{addr.phone}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Delivery zone + Subtotal + checkout */}
              <div className="border-t border-border pt-4 space-y-3">
                {/* Zone selector */}
                {deliveryRates && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <p className="text-xs text-muted">
                        {locale === "bn" ? "ডেলিভারি এলাকা" : "Delivery Zone"}
                      </p>
                      {parseFloat(cartWeightKg) > 0 && (
                        <p className="text-xs text-muted">
                          {locale === "bn" ? "আনুমানিক ওজন" : "Approx. weight"}{" "}
                          <span className="font-medium text-muted">
                            {formatNumber(parseFloat(cartWeightKg), locale)} kg
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(["inside", "outside"] as const).map(z => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => setDeliveryZone(z)}
                          className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${deliveryZone === z ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "border-border text-muted hover:border-amber-300"}`}
                        >
                          {z === "inside" ? (
                            <>
                              {locale === "bn" ? "ঢাকার ভিতরে" : "Inside Dhaka"}{" "}
                              (
                              <span className="font-bold">
                                ৳
                                {formatNumber(
                                  insideCharge,
                                  locale,
                                )}
                              </span>
                              )
                            </>
                          ) : (
                            <>
                              {locale === "bn"
                                ? "ঢাকার বাইরে"
                                : "Outside Dhaka"}{" "}
                              (
                              <span className="font-bold">
                                ৳
                                {formatNumber(
                                  outsideCharge,
                                  locale,
                                )}
                              </span>
                              )
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="flex justify-between font-bold  text-sm text-muted">
                  <span>{t("cart.subtotal")}</span>
                  <span>
                    {formatAmount(
                      parseFloat(String(cart?.subtotal ?? 0)) +
                        parseFloat(String(cart?.discount_amount ?? 0)),
                      locale,
                    )}
                  </span>
                </div>
                <FreeDeliveryNudge subtotal={parseFloat(String(cart?.subtotal ?? 0))} locale={locale} />
                {cart?.discount_amount &&
                  parseFloat(cart.discount_amount) > 0 && (
                    <div className="flex justify-between text-sm text-green-600 font-bold">
                      <span>{locale === "bn" ? "ছাড়" : "Discount"}</span>
                      <span>
                        − {formatAmount(cart.discount_amount, locale)}
                      </span>
                    </div>
                  )}
                {deliveryRates && (
                  <div className="flex justify-between font-bold text-sm text-muted">
                    <span>
                      {locale === "bn" ? "ডেলিভারি চার্জ" : "Delivery Charge"}
                    </span>
                    <span>
                      {formatAmount(
                        deliveryChargeFor(parseFloat(String(cart?.subtotal ?? 0))),
                        locale,
                        0,
                      )}
                    </span>
                  </div>
                )}
                {/* Promo code (registered customers, website channel — first
                    order on the website only; see PromoCode.scope) */}
                <div className="space-y-1.5">
                  {appliedPromo ? (
                    <div className="flex items-center justify-between gap-2 bg-green-50 dark:bg-green-900/30 border border-green-100 dark:border-green-800 rounded-lg px-3 py-2">
                      <span className="text-xs font-bold text-green-700 dark:text-green-400">
                        🎟️ {appliedPromo.code}
                        {" "}
                        {appliedPromo.discount_type === "PERCENT"
                          ? `(${appliedPromo.discount_value}%)`
                          : `(৳${appliedPromo.discount_value})`}
                      </span>
                      <button
                        type="button"
                        onClick={handleRemovePromo}
                        className="text-xs font-medium text-muted hover:text-body"
                      >
                        {locale === "bn" ? "সরান" : "Remove"}
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={e => {
                          setPromoInput(e.target.value.toUpperCase());
                          if (promoError) setPromoError(null);
                        }}
                        placeholder={locale === "bn" ? "প্রোমো কোড" : "Promo code"}
                        className="input-field flex-1 text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleApplyPromo}
                        disabled={!promoInput.trim() || checkingPromo}
                        className="btn-secondary text-sm shrink-0 disabled:opacity-50"
                      >
                        {checkingPromo
                          ? (locale === "bn" ? "যাচাই হচ্ছে..." : "Checking...")
                          : (locale === "bn" ? "প্রয়োগ করুন" : "Apply")}
                      </button>
                    </div>
                  )}
                  {promoError && (
                    <p className="text-xs text-red-600 dark:text-red-400">{promoError}</p>
                  )}
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-sm text-green-600 font-bold">
                    <span>{locale === "bn" ? "প্রোমো ছাড়" : "Promo discount"}</span>
                    <span>
                      − {formatAmount(
                        discountForPromo(appliedPromo, parseFloat(String(cart?.subtotal ?? 0))),
                        locale,
                      )}
                    </span>
                  </div>
                )}
                {(() => {
                  const sub = parseFloat(String(cart?.subtotal ?? 0));
                  const dc = deliveryRates ? deliveryChargeFor(sub) : 0;
                  const promoDiscount = appliedPromo ? discountForPromo(appliedPromo, sub) : 0;
                  const cashbackBalance = parseFloat(
                    me?.profile.cashback_balance || "0",
                  );
                  const cashbackToUse = Math.min(cashbackBalance, Math.max(sub + dc - promoDiscount, 0));
                  return cashbackToUse > 0 ? (
                    <div className="flex justify-between text-sm text-purple-600 font-bold">
                      <span>
                        {locale === "bn"
                          ? "ক্যাশব্যাক প্রযোজ্য"
                          : "Cashback Applied"}
                      </span>
                      <span>− {formatAmount(cashbackToUse, locale)}</span>
                    </div>
                  ) : null;
                })()}
                <div className="flex justify-between text-lg font-bold border-t border-border pt-2">
                  <span>{locale === "bn" ? "সর্বমোট" : "Grand Total"}</span>
                  <span className="text-amber-700">
                    {(() => {
                      const sub = parseFloat(String(cart?.subtotal ?? 0));
                      const dc = deliveryRates ? deliveryChargeFor(sub) : 0;
                      const promoDiscount = appliedPromo ? discountForPromo(appliedPromo, sub) : 0;
                      const cashbackBalance = parseFloat(
                        me?.profile.cashback_balance || "0",
                      );
                      const cashbackToUse = Math.min(cashbackBalance, Math.max(sub + dc - promoDiscount, 0));
                      return formatAmount(Math.max(sub + dc - promoDiscount - cashbackToUse, 0), locale);
                    })()}
                  </span>
                </div>
                {cart?.discount_amount &&
                  parseFloat(cart.discount_amount) > 0 && (
                    <div className="flex items-center justify-center gap-1.5 bg-green-50 dark:bg-green-900/30 border border-green-100 dark:border-green-800 rounded-lg px-3 py-2 text-xs font-bold text-green-700 dark:text-green-400">
                      🎉{" "}
                      {locale === "bn"
                        ? `আপনি ${formatAmount(cart.discount_amount, locale)} সাশ্রয় করছেন!`
                        : `You're saving ${formatAmount(cart.discount_amount, locale)}!`}
                    </div>
                  )}
                <button
                  onClick={openCheckoutFlow}
                  disabled={addresses.length > 0 && !selectedAddressId}
                  className="btn-primary w-full"
                >
                  {t("cart.checkout")}
                </button>
                <DeliveryPartners locale={locale} />
              </div>
            </div>
          </div>
        )}

        {removeTarget && !removeTarget.isGuest && (
          <RemoveConfirmModal
            locale={locale}
            productName={removeTarget.name}
            onConfirm={() => {
              trackEvent("remove_from_cart", { items: [{ item_id: removeTarget.id, item_name: removeTarget.name }] });
              removeItem(removeTarget.id);
              setRemoveTarget(null);
            }}
            onCancel={() => setRemoveTarget(null)}
          />
        )}
        {showAddAddressModal && (
          <AddAddressModal
            locale={locale}
            onCreate={handleCreateAddress}
            creating={creatingAddress}
            onClose={() => setShowAddAddressModal(false)}
          />
        )}
        {showPaymentModal && (
          <PaymentMethodModal
            locale={locale}
            onSelect={handlePaymentSelect}
            onCancel={() => setShowPaymentModal(false)}
          />
        )}
        {showConfirm &&
          (() => {
            const sub = parseFloat(String(cart?.subtotal ?? 0));
            const dc = deliveryRates ? deliveryChargeFor(sub) : 0;
            const discountAmt = parseFloat(cart?.discount_amount || "0");
            const cashbackBalance = parseFloat(
              me?.profile.cashback_balance || "0",
            );
            const cashbackToUse = Math.min(cashbackBalance, sub + dc);
            return (
              <ConfirmModal
                locale={locale}
                lines={confirmLines}
                paymentMethod={paymentMethod}
                subtotal={formatAmount(sub + discountAmt, locale)}
                discount={discountAmt}
                deliveryCharge={formatAmount(dc, locale, 0)}
                deliveryAmount={dc}
                cashbackUsed={cashbackToUse}
                grandTotal={sub + dc - cashbackToUse}
                onConfirm={handleCheckout}
                onCancel={() => setShowConfirm(false)}
                loading={checkingOut}
              />
            );
          })()}
      </div>
    );
  }

  // Guest cart
  const guestConfirmLines = guestItems.map(i => ({
    label: locale === "bn" ? i.name_bn : i.name_en,
    qty: i.quantity,
    price: formatAmount(
      parseFloat(i.original_unit_price || i.unit_price) * i.quantity,
      locale,
      0,
    ),
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-3">
      {offerBanners}
      {guestItems.length === 0 ? (
        <div className="card text-center py-16 text-muted">
          <ShoppingCart className="w-10 h-10 mx-auto mb-4 text-muted" />
          <p>{t("cart.empty")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <div className="card divide-y divide-border p-0 overflow-hidden">
              {guestItems.map(item => {
                const name = locale === "bn" ? item.name_bn : item.name_en;
                const total = (
                  parseFloat(item.unit_price) * item.quantity
                ).toFixed(2);
                const itemVariantLabel = locale === "bn" ? (item.variant_label_bn || item.variant_label_en) : (item.variant_label_en || item.variant_label_bn);
                return (
                  <div key={`${item.product_id}:${item.variant_id ?? ""}`} className="px-4 py-3 space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-amber-50 shrink-0 flex items-center justify-center">
                        {item.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.image}
                            alt={name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xl">
                            {item.is_package ? "🎁" : "🪔"}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-body text-sm truncate">
                          {name}
                          {itemVariantLabel && (
                            <span className="ml-1.5 text-[11px] font-normal text-muted">
                              ({itemVariantLabel})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted flex items-center gap-1">
                          {parseFloat(item.original_unit_price) >
                            parseFloat(item.unit_price) && (
                            <span className="line-through">
                              {formatAmount(
                                item.original_unit_price,
                                locale,
                                0,
                              )}
                            </span>
                          )}
                          <span
                            className={
                              parseFloat(item.original_unit_price) >
                              parseFloat(item.unit_price)
                                ? "text-green-600 font-bold"
                                : ""
                            }
                          >
                            {formatAmount(item.unit_price, locale, 0)}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() =>
                            item.quantity > 1
                              ? guestUpdateQty(
                                  item.product_id,
                                  item.quantity - 1,
                                  item.variant_id,
                                )
                              : setRemoveTarget({
                                  id: item.product_id,
                                  name,
                                  isGuest: true,
                                  variantId: item.variant_id,
                                })
                          }
                          className="w-6 h-6 bg-amber-100 rounded text-amber-700 text-sm flex items-center justify-center hover:bg-amber-200"
                        >
                          −
                        </button>
                        <span className="text-sm font-bold w-7 text-center">
                          {formatNumber(item.quantity, locale)}
                        </span>
                        <button
                          onClick={() =>
                            guestUpdateQty(
                              item.product_id,
                              Math.min(item.quantity + 1, item.stock),
                              item.variant_id,
                            )
                          }
                          className="w-6 h-6 bg-amber-100 rounded text-amber-700 text-sm flex items-center justify-center hover:bg-amber-200"
                        >
                          +
                        </button>
                      </div>
                      <div className="text-right shrink-0 w-20">
                        <p className="font-bold text-amber-700 text-sm">
                          {formatAmount(total, locale, 0)}
                        </p>
                        <button
                          onClick={() =>
                            setRemoveTarget({
                              id: item.product_id,
                              name,
                              isGuest: true,
                              variantId: item.variant_id,
                            })
                          }
                          className="text-xs text-red-400 hover:text-red-700"
                        >
                          {t("cart.remove")}
                        </button>
                      </div>
                    </div>
                    {item.is_package && item.package_items?.length > 0 && (
                      <div
                        className="pl-3 border-l-2 border-amber-100 space-y-0.5"
                        style={{ marginLeft: "60px" }}
                      >
                        {item.package_items.map((pi, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-xs text-muted"
                          >
                            <span className="flex items-center gap-1">
                              <span className="w-1 h-1 rounded-full bg-amber-300 shrink-0" />
                              {locale === "bn"
                                ? pi.component_name_bn
                                : pi.component_name_en}
                            </span>
                            <span>
                              ×
                              {formatNumber(
                                Math.round(Number(pi.quantity) * item.quantity),
                                locale,
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-base text-muted mt-3">
              <Link
                href={`/${locale}/auth/login`}
                className="text-amber-700 hover:underline font-medium"
              >
                {t("nav.login")}
              </Link>{" "}
              {locale === "bn"
                ? "করুন দ্রুত চেকআউটের জন্য"
                : "for faster checkout"}
            </p>
          </div>

          <form onSubmit={handleGuestCheckout} className="card space-y-3">
            <h2 className="font-bold text-body text-lg">
              {t("cart.guestCheckout")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FloatingInput
                required
                label={`${t("profile.fullNameBn")} *`}
                value={form.name_bn}
                onChange={e =>
                  setForm(f => ({ ...f, name_bn: e.target.value }))
                }
              />
              <FloatingInput
                required
                label={`${t("auth.phone")} *`}
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <FloatingTextarea
              required
              label={`${t("profile.address")} *`}
              value={form.address_bn}
              onChange={e =>
                setForm(f => ({ ...f, address_bn: e.target.value }))
              }
              rows={2}
            />
            <div className="grid grid-cols-3 gap-3">
              <FloatingInput
                label={t("profile.district")}
                value={form.district}
                onChange={e =>
                  setForm(f => ({ ...f, district: e.target.value }))
                }
              />
              <FloatingInput
                label={t("profile.thana")}
                value={form.thana}
                onChange={e => setForm(f => ({ ...f, thana: e.target.value }))}
              />
              <FloatingInput
                label={t("profile.postCode")}
                value={form.post_code}
                onChange={e =>
                  setForm(f => ({ ...f, post_code: e.target.value }))
                }
              />
            </div>
            <FloatingTextarea
              label={t("cart.notes")}
              value={form.notes_bn}
              onChange={e => setForm(f => ({ ...f, notes_bn: e.target.value }))}
              rows={2}
            />
            {/* Delivery zone selector */}
            {deliveryRates && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs text-muted">
                    {locale === "bn" ? "ডেলিভারি এলাকা" : "Delivery Zone"}
                  </p>
                  {parseFloat(cartWeightKg) > 0 && (
                    <p className="text-xs text-muted">
                      {locale === "bn" ? "আনুমানিক ওজন" : "Approx. weight"}{" "}
                      <span className="font-medium text-muted">
                        {formatNumber(parseFloat(cartWeightKg), locale)} kg
                      </span>
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["inside", "outside"] as const).map(z => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => setDeliveryZone(z)}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors ${deliveryZone === z ? "border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "border-border text-muted hover:border-amber-300"}`}
                    >
                      {z === "inside" ? (
                        <>
                          {locale === "bn" ? "ঢাকার ভিতরে" : "Inside Dhaka"} (
                          <span className="font-bold">
                            ৳{formatNumber(insideCharge, locale)}
                          </span>
                          )
                        </>
                      ) : (
                        <>
                          {locale === "bn" ? "ঢাকার বাইরে" : "Outside Dhaka"} (
                          <span className="font-bold">
                            ৳{formatNumber(outsideCharge, locale)}
                          </span>
                          )
                        </>
                      )}
                    </button>
                  ))}
                </div>
                <div className="mt-2 space-y-1.5">
                  {/* Promo codes are registered-customers only (see
                      promoErrorMessage/discountForPromo in cartApi.ts) —
                      guest checkout has no promo input at all, so point
                      guests at login instead of leaving them to wonder
                      why there's no field for it. Only shown when there's
                      actually an active website promo right now. */}
                  {hasActiveWebsitePromo && (
                    <p className="text-xs text-muted bg-surface-alt rounded-lg px-3 py-2">
                      {locale === "bn" ? (
                        <>
                          প্রোমো কোড ব্যবহার করতে{" "}
                          <Link href={`/${locale}/auth/login`} className="text-amber-600 font-medium hover:underline">
                            লগইন করুন
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link href={`/${locale}/auth/login`} className="text-amber-600 font-medium hover:underline">
                            Login
                          </Link>{" "}
                          to use a promo code
                        </>
                      )}
                    </p>
                  )}
                  <div className="flex justify-between font-bold text-sm text-muted">
                    <span>{locale === "bn" ? "সাবটোটাল" : "Subtotal"}</span>
                    <span>
                      {formatAmount(
                        guestSubtotal() + guestDiscountAmount(),
                        locale,
                        0,
                      )}
                    </span>
                  </div>
                  {guestDiscountAmount() > 0 && (
                    <div className="flex justify-between text-sm text-green-600 font-bold">
                      <span>{locale === "bn" ? "ছাড়" : "Discount"}</span>
                      <span>
                        − {formatAmount(guestDiscountAmount(), locale, 0)}
                      </span>
                    </div>
                  )}
                  <FreeDeliveryNudge subtotal={guestSubtotal()} locale={locale} />
                  <div className="flex justify-between font-bold text-sm text-muted">
                    <span>
                      {locale === "bn" ? "ডেলিভারি চার্জ" : "Delivery Charge"}
                    </span>
                    <span>
                      {formatAmount(
                        deliveryChargeFor(guestSubtotal()),
                        locale,
                        0,
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold border-t border-border pt-1.5">
                    <span>{locale === "bn" ? "সর্বমোট" : "Grand Total"}</span>
                    <span className="text-amber-700">
                      {formatAmount(
                        guestSubtotal() + deliveryChargeFor(guestSubtotal()),
                        locale,
                        0,
                      )}
                    </span>
                  </div>
                  {guestDiscountAmount() > 0 && (
                    <div className="flex items-center justify-center gap-1.5 bg-green-50 dark:bg-green-900/30 border border-green-100 dark:border-green-800 rounded-lg px-3 py-2 text-xs font-bold text-green-700 dark:text-green-400">
                      🎉{" "}
                      {locale === "bn"
                        ? `আপনি ${formatAmount(guestDiscountAmount(), locale, 0)} সাশ্রয় করছেন!`
                        : `You're saving ${formatAmount(guestDiscountAmount(), locale, 0)}!`}
                    </div>
                  )}
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full"
            >
              {t("cart.placeOrder")}
            </button>
            <DeliveryPartners locale={locale} />
          </form>
        </div>
      )}

      {removeTarget?.isGuest && (
        <RemoveConfirmModal
          locale={locale}
          productName={removeTarget.name}
          onConfirm={() => {
            trackEvent("remove_from_cart", { items: [{ item_id: removeTarget.variantId ?? removeTarget.id, item_name: removeTarget.name }] });
            guestRemove(removeTarget.id, removeTarget.variantId);
            setRemoveTarget(null);
          }}
          onCancel={() => setRemoveTarget(null)}
        />
      )}
      {showPaymentModal && (
        <PaymentMethodModal
          locale={locale}
          onSelect={handlePaymentSelect}
          onCancel={() => setShowPaymentModal(false)}
        />
      )}
      {showConfirm &&
        (() => {
          const sub = guestSubtotal();
          const dc = deliveryRates ? deliveryChargeFor(sub) : 0;
          return (
            <ConfirmModal
              locale={locale}
              lines={guestConfirmLines}
              paymentMethod={paymentMethod}
              subtotal={formatAmount(sub + guestDiscountAmount(), locale)}
              discount={guestDiscountAmount()}
              deliveryCharge={formatAmount(dc, locale, 0)}
              deliveryAmount={dc}
              cashbackUsed={0}
              grandTotal={sub + dc}
              onConfirm={confirmGuestCheckout}
              onCancel={() => setShowConfirm(false)}
              loading={submitting}
            />
          );
        })()}
    </div>
  );
}
