'use client'

import { useState } from 'react'
import { useLocale } from 'next-intl'
import { FloatingInput, FloatingSelect, FloatingDatePicker, Checkbox } from '@/components/ui/forms'
import BulkProductPicker from '@/components/admin/products/BulkProductPicker'
import { toast } from '@/store/toastStore'
import { useCreateDiscountMutation, useBulkCreateDiscountMutation } from '@/api/discounts/discountsApi'
import { useGetProductsQuery } from '@/api/products/productsApi'
import { formatAmount } from '@/utils/format'
import { getErrorMessage, getFieldErrors } from '@/utils/apiError'

const EMPTY = {
  product: '',
  discount_type: 'PERCENTAGE',
  discount_value: '',
  scope: 'BOTH',
  free_delivery: false,
  note: '',
  start_date: '',
  end_date: '',
}

export default function DiscountForm() {
  const locale = useLocale()
  const isBn   = locale === 'bn'

  const [mode, setMode] = useState<'single' | 'bulk'>('single')
  const [form, setForm] = useState(EMPTY)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const { data: products } = useGetProductsQuery({ page_size: 200, include_inactive: false })
  const [create, { isLoading: creating }] = useCreateDiscountMutation()
  const [bulkCreate, { isLoading: bulkCreating }] = useBulkCreateDiscountMutation()

  const set = (key: keyof typeof EMPTY, val: string) =>
    setForm(p => ({ ...p, [key]: val }))

  const toggleSelected = (id: string) =>
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const selectAllIds = (ids: string[]) =>
    setSelectedIds(prev => new Set([...prev, ...ids]))

  const deselectAllIds = (ids: string[]) =>
    setSelectedIds(prev => {
      const next = new Set(prev)
      ids.forEach(id => next.delete(id))
      return next
    })

  const resetSharedFields = () =>
    setForm(p => ({ ...EMPTY, product: p.product }))

  // A discount that's neither a real price cut NOR free delivery does
  // nothing — same rule the backend enforces (DiscountSerializer.validate),
  // checked here too so the button disables and an inline error shows
  // immediately instead of only after a round trip.
  const hasValidValue = !!form.discount_value && parseFloat(form.discount_value) > 0
  const valueOrFreeDelivery = hasValidValue || form.free_delivery

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldErrors({})
    if (!valueOrFreeDelivery) {
      const msg = isBn
        ? 'শূন্যের বেশি একটি ছাড়ের পরিমাণ দিন, অথবা ফ্রি ডেলিভারি চালু করুন।'
        : 'Enter a discount value greater than 0, or enable Free Delivery.'
      setFieldErrors({ discount_value: msg })
      toast.error(msg)
      return
    }

    if (mode === 'bulk') {
      if (selectedIds.size === 0) return
      try {
        const created = await bulkCreate({
          product_ids: Array.from(selectedIds),
          discount_type: form.discount_type,
          discount_value: form.discount_value || '0',
          scope: form.scope,
          free_delivery: form.free_delivery,
          note: form.note,
          start_date: form.start_date || null,
          end_date:   form.end_date   || null,
        }).unwrap()
        setSelectedIds(new Set())
        resetSharedFields()
        toast.success(
          isBn ? `${created.length}টি পণ্যে ডিসকাউন্ট যোগ হয়েছে` : `Discount added to ${created.length} product(s)`,
        )
      } catch (err) {
        setFieldErrors(getFieldErrors(err))
        toast.error(getErrorMessage(err, locale))
      }
      return
    }

    if (!form.product) return
    try {
      await create({
        ...form,
        discount_value: form.discount_value || '0',
        start_date: form.start_date || null,
        end_date:   form.end_date   || null,
      }).unwrap()
      setForm(EMPTY)
      toast.success(isBn ? 'ডিসকাউন্ট যোগ হয়েছে' : 'Discount created')
    } catch (err) {
      setFieldErrors(getFieldErrors(err))
      toast.error(getErrorMessage(err, locale))
    }
  }

  const productOptions = products?.data ?? []
  const selectedProduct = productOptions.find(p => p.id === form.product)
  const startDateObj = form.start_date ? new Date(form.start_date) : undefined

  const newPrice = (() => {
    if (!selectedProduct) return null
    const price = parseFloat(selectedProduct.unit_price)
    const val = parseFloat(form.discount_value)
    if (!val || val <= 0) return price
    const raw = form.discount_type === 'PERCENTAGE' ? (price * val) / 100 : val
    return Math.max(0, price - Math.min(raw, price))
  })()

  const submitDisabled = mode === 'single'
    ? (creating || !form.product || !valueOrFreeDelivery)
    : (bulkCreating || selectedIds.size === 0 || !valueOrFreeDelivery)

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-muted">{isBn ? 'নতুন ডিসকাউন্ট' : 'New Discount'}</h3>
        <div className="inline-flex rounded-lg border border-border p-0.5">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`px-2.5 py-1 text-xs rounded-md transition-colors ${mode === 'single' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-medium' : 'text-muted hover:text-muted'}`}
          >
            {isBn ? 'একক' : 'Single'}
          </button>
          <button
            type="button"
            onClick={() => setMode('bulk')}
            className={`px-2.5 py-1 text-xs rounded-md transition-colors ${mode === 'bulk' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-medium' : 'text-muted hover:text-muted'}`}
          >
            {isBn ? 'বাল্ক' : 'Bulk'}
          </button>
        </div>
      </div>

      <form onSubmit={handleCreate} className="space-y-3">
        {mode === 'single' ? (
          <>
            <FloatingSelect
              label={isBn ? 'পণ্য' : 'Product'}
              value={form.product}
              onChange={val => set('product', val)}
              placeholder={isBn ? 'পণ্য বেছে নিন' : 'Select product'}
              options={productOptions.map(p => ({
                value: p.id,
                label: isBn ? p.name_bn : p.name_en,
                image: p.images?.[0]?.image ?? null,
              }))}
            />

            {selectedProduct && (
              <div className="px-3 py-2 bg-background rounded-lg text-xs space-y-2">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-muted">{isBn ? 'ক্রয় মূল্য' : 'Purchase Price'}</p>
                    <p className="font-semibold text-muted">{formatAmount(selectedProduct.cost_price, locale, 2)}</p>
                  </div>
                  <div>
                    <p className="text-muted">{isBn ? 'বিক্রয় মূল্য' : 'Selling Price'}</p>
                    <p className="font-semibold text-muted">{formatAmount(selectedProduct.unit_price, locale, 2)}</p>
                  </div>
                </div>

                {selectedProduct.active_discount_type && (
                  <div className="flex items-center gap-4 pt-2 border-t border-border">
                    <div>
                      <p className="text-muted">{isBn ? 'বিদ্যমান ছাড়' : 'Existing Discount'}</p>
                      <p className="font-semibold text-amber-700 dark:text-amber-400">
                        {selectedProduct.active_discount_type === 'PERCENTAGE'
                          ? `${selectedProduct.active_discount_value}%`
                          : formatAmount(selectedProduct.active_discount_value ?? '0', locale, 2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted">{isBn ? 'বর্তমান মূল্য' : 'Current Price'}</p>
                      <p className="font-semibold text-muted">{formatAmount(selectedProduct.effective_price, locale, 2)}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <BulkProductPicker
            selected={selectedIds}
            onToggle={toggleSelected}
            onClear={() => setSelectedIds(new Set())}
            onSelectAll={selectAllIds}
            onDeselectAll={deselectAllIds}
            locale={locale}
          />
        )}

        <div className="grid grid-cols-2 gap-3">
          <FloatingSelect
            label={isBn ? 'ছাড়ের ধরন' : 'Discount Type'}
            value={form.discount_type}
            onChange={val => set('discount_type', val)}
          >
            <option value="PERCENTAGE">{isBn ? 'শতাংশ (%)' : 'Percentage (%)'}</option>
            <option value="FLAT">{isBn ? 'নির্দিষ্ট পরিমাণ (৳)' : 'Flat Amount (৳)'}</option>
          </FloatingSelect>

          <FloatingInput
            label={form.discount_type === 'PERCENTAGE'
              ? (isBn ? 'ছাড় (%)' : 'Discount (%)')
              : (isBn ? 'ছাড় (৳)' : 'Discount (৳)')}
            type="number"
            min="0"
            step="0.01"
            value={form.discount_value}
            onChange={e => { set('discount_value', e.target.value); setFieldErrors({}) }}
            error={fieldErrors.discount_value}
          />
        </div>

        <FloatingSelect
          label={isBn ? 'প্রযোজ্য মাধ্যম' : 'Applies To'}
          value={form.scope}
          onChange={val => set('scope', val)}
        >
          <option value="BOTH">{isBn ? 'অ্যাপ ও ওয়েবসাইট উভয়ই' : 'App & Website (Both)'}</option>
          <option value="MOBILE_APP">{isBn ? 'শুধু অ্যাপ' : 'App Only'}</option>
          <option value="WEBSITE">{isBn ? 'শুধু ওয়েবসাইট' : 'Website Only'}</option>
        </FloatingSelect>

        <Checkbox
          checked={form.free_delivery}
          onChange={() => { setForm(p => ({ ...p, free_delivery: !p.free_delivery })); setFieldErrors({}) }}
          label={isBn ? 'ফ্রি ডেলিভারি (এই পণ্যের ওজন ডেলিভারি চার্জে যুক্ত হবে না)' : "Free delivery (this product's weight won't count toward the delivery charge)"}
        />

        {mode === 'single' && selectedProduct && newPrice !== null && parseFloat(form.discount_value || '0') > 0 && (
          <div className="flex items-center justify-between px-3 py-2 bg-green-50 dark:bg-green-900/30 border border-green-100 dark:border-green-800 rounded-lg text-xs">
            <span className="text-green-600 dark:text-green-400">{isBn ? 'নতুন মূল্য হবে' : 'New price will be'}</span>
            <span className="flex items-baseline gap-1.5">
              <span className="font-bold text-green-700 dark:text-green-400">{formatAmount(newPrice, locale, 2)}</span>
              <span className="text-muted line-through">{formatAmount(selectedProduct.unit_price, locale, 2)}</span>
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <FloatingDatePicker
            label={isBn ? 'শুরুর তারিখ' : 'Start Date'}
            value={form.start_date}
            onChange={val => set('start_date', val)}
            clearable
          />
          <FloatingDatePicker
            label={isBn ? 'শেষের তারিখ' : 'End Date'}
            value={form.end_date}
            onChange={val => set('end_date', val)}
            minDate={startDateObj}
            clearable
          />
        </div>

        <FloatingInput
          label={isBn ? 'নোট (ঐচ্ছিক)' : 'Note (optional)'}
          value={form.note}
          onChange={e => set('note', e.target.value)}
        />

        <button type="submit" disabled={submitDisabled} className="btn-primary w-full">
          {mode === 'single'
            ? (creating ? (isBn ? 'যোগ হচ্ছে...' : 'Adding...') : (isBn ? 'ডিসকাউন্ট যোগ করুন' : 'Add Discount'))
            : (bulkCreating
              ? (isBn ? 'যোগ হচ্ছে...' : 'Adding...')
              : (isBn ? `${selectedIds.size}টি পণ্যে যোগ করুন` : `Add to ${selectedIds.size} product(s)`))}
        </button>
      </form>
    </div>
  )
}
