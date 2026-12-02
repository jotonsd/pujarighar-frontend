'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Pencil, RefreshCw } from 'lucide-react'
import { SalesOrder } from '@/lib/types'
import CopyButton from '@/components/ui/CopyButton'
import { FloatingInput } from '@/components/ui/forms'
import { localName } from '@/utils/format'
import { toast } from '@/store/toastStore'
import { useUpdateShippingMutation, useDetectShippingLocationMutation } from '@/api/orders/ordersApi'

interface Props {
  order: SalesOrder
}

// Shipping address stays editable right up through being handed off for
// delivery (ASSIGNED — a delivery person or courier is picked, but hasn't
// physically picked the package up yet) — locked once PICKED, since that's
// the moment it's actually in transit and changing the destination no
// longer reflects where the package is actually headed.
const SHIPPING_EDITABLE_STATUSES = ['PENDING', 'CONFIRMED', 'PACKED', 'ASSIGNED']

export default function OrderShipping({ order }: Props) {
  const t      = useTranslations()
  const locale = useLocale()
  const isBn   = locale === 'bn'

  const [editing, setEditing]   = useState(false)
  const [form, setForm]         = useState({
    shipping_name_bn:    order.shipping_name_bn,
    shipping_name_en:    order.shipping_name_en,
    shipping_phone:      order.shipping_phone,
    shipping_address_bn: order.shipping_address_bn,
    shipping_district:   order.shipping_district,
    shipping_thana:      order.shipping_thana,
    shipping_post_code:  order.shipping_post_code,
  })

  const [updateShipping, { isLoading: saving }] = useUpdateShippingMutation()
  const [detectLocation, { isLoading: detecting }] = useDetectShippingLocationMutation()

  const f = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const handleDetectLocation = async () => {
    try {
      const { district, thana, post_code, formatted_address } = await detectLocation(order.id).unwrap()
      if (!district && !thana && !post_code && !formatted_address) {
        toast.error(isBn ? 'ঠিকানা থেকে শনাক্ত করা যায়নি' : 'Could not detect from the address')
        return
      }
      // Just a suggestion — fills the fields for the admin to review/edit,
      // but doesn't save on its own; they still confirm with the regular
      // Save button below, same as any other manual edit to this form.
      setForm(p => ({
        ...p,
        shipping_address_bn: formatted_address || p.shipping_address_bn,
        shipping_district:   district  || p.shipping_district,
        shipping_thana:      thana     || p.shipping_thana,
        shipping_post_code:  post_code || p.shipping_post_code,
      }))
      toast.success(isBn ? 'ঠিকানার পরামর্শ দেওয়া হয়েছে — সংরক্ষণ করতে Save চাপুন' : 'Suggested address filled in — click Save to confirm')
    } catch {
      toast.error(isBn ? 'শনাক্ত করতে ব্যর্থ হয়েছে' : 'Detection failed')
    }
  }

  const handleSave = async () => {
    try {
      await updateShipping({ id: order.id, ...form }).unwrap()
      toast.success(isBn ? 'ঠিকানা আপডেট হয়েছে' : 'Shipping updated')
      setEditing(false)
    } catch {
      toast.error(isBn ? 'আপডেট ব্যর্থ হয়েছে' : 'Update failed')
    }
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-muted">{t('order.shipping')}</h2>
        {!editing && SHIPPING_EDITABLE_STATUSES.includes(order.status) && (
          <button
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 px-2.5 py-1 rounded-lg transition-colors"
          >
            <Pencil className="w-3 h-3" />
            {isBn ? 'সম্পাদনা' : 'Edit'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <FloatingInput
              label={isBn ? 'নাম (বাংলা)' : 'Name (BN)'}
              value={form.shipping_name_bn}
              onChange={f('shipping_name_bn')}
            />
            <FloatingInput
              label={isBn ? 'নাম (ইংরেজি)' : 'Name (EN)'}
              value={form.shipping_name_en}
              onChange={f('shipping_name_en')}
            />
          </div>
          <FloatingInput
            label={isBn ? 'ফোন *' : 'Phone *'}
            value={form.shipping_phone}
            onChange={f('shipping_phone')}
            placeholder="01XXXXXXXXX"
          />
          <FloatingInput
            label={isBn ? 'ঠিকানা' : 'Address'}
            value={form.shipping_address_bn}
            onChange={f('shipping_address_bn')}
          />
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted">
              {isBn ? 'AI দিয়ে ঠিকানা সাজানো ও জেলা, থানা, পোস্ট কোডের পরামর্শ নিন' : 'Get an AI suggestion for a cleaner address, district, thana & post code'}
            </p>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={detecting || saving}
              className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${detecting ? 'animate-spin' : ''}`} />
              {detecting ? (isBn ? 'শনাক্ত হচ্ছে...' : 'Detecting...') : (isBn ? 'রিফ্রেশ' : 'Refresh')}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FloatingInput
              label={isBn ? 'জেলা' : 'District'}
              value={form.shipping_district}
              onChange={f('shipping_district')}
            />
            <FloatingInput
              label={isBn ? 'থানা' : 'Thana'}
              value={form.shipping_thana}
              onChange={f('shipping_thana')}
            />
            <FloatingInput
              label={isBn ? 'পোস্ট কোড' : 'Post Code'}
              value={form.shipping_post_code}
              onChange={f('shipping_post_code')}
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex-1 text-sm">
              {saving ? (isBn ? 'সংরক্ষণ...' : 'Saving...') : (isBn ? 'সংরক্ষণ করুন' : 'Save')}
            </button>
            <button onClick={() => setEditing(false)} disabled={saving} className="btn-secondary flex-1 text-sm">
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted mb-0.5">{isBn ? 'নাম' : 'Name'}</p>
            <p className="font-medium text-body">{localName(order.shipping_name_bn, order.shipping_name_en, isBn)}</p>
          </div>
          <div>
            <p className="text-xs text-muted mb-0.5">{isBn ? 'ফোন' : 'Phone'}</p>
            <p className="font-medium text-body flex items-center gap-1.5">{order.shipping_phone}{order.shipping_phone && <CopyButton value={order.shipping_phone} isBn={isBn} />}</p>
          </div>
          {(order.shipping_address_bn || order.shipping_address_en) && (
            <div className="col-span-2">
              <p className="text-xs text-muted mb-0.5">{isBn ? 'ঠিকানা' : 'Address'}</p>
              <p className="font-medium text-body">{isBn ? (order.shipping_address_bn || order.shipping_address_en) : (order.shipping_address_en || order.shipping_address_bn)}</p>
            </div>
          )}
          {order.shipping_district && (
            <div className="col-span-2">
              <p className="text-xs text-muted mb-0.5">{isBn ? 'জেলা / থানা / পোস্ট কোড' : 'District / Thana / Post Code'}</p>
              <p className="font-medium text-body">{order.shipping_district}, {order.shipping_thana} — {order.shipping_post_code}</p>
            </div>
          )}
          {(order.notes_bn || order.notes_en) && (
            <div className="col-span-2">
              <p className="text-xs text-muted mb-0.5">{isBn ? 'কাস্টমারের মন্তব্য' : 'Customer Note'}</p>
              <p className="font-medium text-body whitespace-pre-wrap">{isBn ? (order.notes_bn || order.notes_en) : (order.notes_en || order.notes_bn)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
