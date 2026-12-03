'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from '@/store/toastStore'
import { SalesOrder, User } from '@/lib/types'
import {
  useApplyDiscountMutation,
  useAssignDeliveryMutation,
  useCancelOrderMutation,
  useConfirmOrderMutation,
  useCreateExchangeMutation,
  useDeliverOrderMutation,
  usePickUpOrderMutation,
  useDispatchOrderMutation,
  useMarkCodPaidMutation,
  usePackOrderMutation,
  usePartialDeliverOrderMutation,
  useReturnOrderMutation,
  useWaiveDeliveryChargeMutation,
  useRestoreDeliveryChargeMutation,
  useChangeDeliveryZoneMutation,
} from '@/api/orders/ordersApi'
import { useGetDeliveryPersonsQuery } from '@/api/users/usersApi'
import {
  useGetCourierProvidersQuery,
  useRefreshCourierStatusMutation,
  useSendOrderToCourierMutation,
} from '@/api/courier/courierApi'
import CancelConfirmModal from './CancelConfirmModal'
import ApplyDiscountModal from './ApplyDiscountModal'
import PartialDeliverModal from './PartialDeliverModal'
import ExchangeModal from './ExchangeModal'
import ChangeDeliveryZoneModal from './ChangeDeliveryZoneModal'
import PaymentConfirmModal from '@/components/ui/PaymentConfirmModal'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { ChevronDown, CheckCircle2, Undo2, RefreshCw, Truck, ExternalLink, RefreshCcw, Loader2 } from 'lucide-react'

interface Props {
  order: SalesOrder
  orderId: string
}

function DeliveryPersonDropdown({
  persons,
  value,
  onChange,
  label,
}: {
  persons: User[]
  value: string
  onChange: (id: string) => void
  label: string
}) {
  const [open, setOpen] = useState(false)
  const selected = persons.find(p => p.id === value)

  return (
    <div className="relative w-56">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border border-border bg-surface text-sm text-left hover:border-amber-400 dark:hover:border-amber-600 focus:outline-none focus:border-amber-500 transition-colors"
      >
        {selected ? (
          <>
            <Avatar src={selected.profile?.avatar ?? null} name={selected.profile?.full_name_bn || selected.email} />
            <span className="flex-1 truncate text-body">
              {selected.profile?.full_name_bn || selected.email}
            </span>
          </>
        ) : (
          <span className="flex-1 text-muted">{label}</span>
        )}
        <ChevronDown className="w-4 h-4 text-muted shrink-0" />
      </button>

      {open && (
        <div className="absolute z-30 mt-1 w-full bg-surface rounded-xl border border-border shadow-lg max-h-52 overflow-y-auto">
          {persons.map(dp => (
            <button
              key={dp.id}
              type="button"
              onClick={() => { onChange(dp.id); setOpen(false) }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-amber-50 dark:hover:bg-amber-900/30 transition-colors ${dp.id === value ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400' : 'text-body'}`}
            >
              <Avatar src={dp.profile?.avatar ?? null} name={dp.profile?.full_name_bn || dp.email} />
              <span className="flex-1 text-left truncate">
                {dp.profile?.full_name_bn || dp.email}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Avatar({ src, name }: { src: string | null; name: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} referrerPolicy="no-referrer" className="w-5 h-5 rounded-full object-cover shrink-0" />
  ) : (
    <div className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 flex items-center justify-center text-xs font-bold shrink-0">
      {name[0]?.toUpperCase()}
    </div>
  )
}

export default function OrderActions({ order, orderId }: Props) {
  const t      = useTranslations()
  const locale = useLocale()
  const [deliveryPersonId, setDeliveryPersonId] = useState('')
  const [showCancelModal, setShowCancelModal]   = useState(false)
  const [showPayModal, setShowPayModal]         = useState(false)
  const [showDiscountModal, setShowDiscountModal] = useState(false)
  const [showDeliverModal, setShowDeliverModal] = useState(false)
  const [showPartialDeliverModal, setShowPartialDeliverModal] = useState(false)
  const [showReturnModal, setShowReturnModal]   = useState(false)
  const [showExchangeModal, setShowExchangeModal] = useState(false)
  const [showWaiveDeliveryModal, setShowWaiveDeliveryModal] = useState(false)
  const [showRestoreDeliveryModal, setShowRestoreDeliveryModal] = useState(false)
  const [showZoneModal, setShowZoneModal] = useState(false)
  const [showAssignDeliveryModal, setShowAssignDeliveryModal] = useState(false)
  const [deliveryMethod, setDeliveryMethod] = useState<'internal' | 'courier'>('internal')
  const [courierProviderId, setCourierProviderId] = useState('')
  const [courierNote, setCourierNote] = useState('')
  const [internalNote, setInternalNote] = useState('')

  const { data: deliveryPersons = [] } = useGetDeliveryPersonsQuery()
  const [confirmOrder, { isLoading: confirming }] = useConfirmOrderMutation()
  const [pack, { isLoading: packing }]            = usePackOrderMutation()
  const [assign, { isLoading: assigning }]        = useAssignDeliveryMutation()
  const [cancel, { isLoading: cancelling }]       = useCancelOrderMutation()
  const [markPaid, { isLoading: markingPaid }]    = useMarkCodPaidMutation()
  const [applyDiscount, { isLoading: discounting }] = useApplyDiscountMutation()
  const [waiveDelivery, { isLoading: waivingDelivery }] = useWaiveDeliveryChargeMutation()
  const [restoreDelivery, { isLoading: restoringDelivery }] = useRestoreDeliveryChargeMutation()
  const [changeZone, { isLoading: changingZone }] = useChangeDeliveryZoneMutation()
  const [pickUp, { isLoading: pickingUp }]        = usePickUpOrderMutation()
  const [dispatch, { isLoading: dispatching }]    = useDispatchOrderMutation()
  const [deliver, { isLoading: delivering }]      = useDeliverOrderMutation()
  const [partialDeliver, { isLoading: partiallyDelivering }] = usePartialDeliverOrderMutation()
  const [returnOrd, { isLoading: returning }]     = useReturnOrderMutation()
  const [createExchange, { isLoading: exchanging }] = useCreateExchangeMutation()

  const { data: courierProviders = [] } = useGetCourierProvidersQuery()
  const activeProviders = courierProviders.filter(p => p.is_active)
  const [sendToCourier, { isLoading: sendingToCourier }] = useSendOrderToCourierMutation()
  const [refreshCourierStatus, { isLoading: refreshingCourier }] = useRefreshCourierStatusMutation()

  const loading = confirming || packing || assigning || cancelling || markingPaid || discounting
    || pickingUp || dispatching || delivering || partiallyDelivering || returning || sendingToCourier || waivingDelivery || restoringDelivery || exchanging

  const hasPayAction = order.payment_method === 'COD' && order.payment_status === 'UNPAID' && !['CANCELLED', 'RETURNED'].includes(order.status)
  const hasStatusAction = ['PENDING', 'CONFIRMED', 'PACKED'].includes(order.status)
  const hasCancelAction = !['ASSIGNED', 'PICKED', 'ON_THE_WAY', 'DELIVERED', 'RETURNED', 'CANCELLED'].includes(order.status)
  const hasDiscountAction = ['PENDING', 'CONFIRMED'].includes(order.status) && order.payment_status === 'UNPAID'
  const hasWaiveDeliveryAction = hasDiscountAction && Number(order.delivery_charge) > 0
  const hasRestoreDeliveryAction = hasDiscountAction && Number(order.delivery_charge) === 0
  // Online-gateway orders carry a percentage gateway fee computed on the old total, so the server refuses those.
  const hasChangeZoneAction = hasDiscountAction && Number(order.gateway_charge_amount ?? 0) === 0
  // Admin can drive the order through every status regardless of whether a delivery
  // person is attached yet — the backend already allows this (admin bypasses the
  // "must be the assigned delivery person" ownership check entirely). Excluded once
  // a courier consignment exists — that order is already being handled externally.
  const hasAssignedPerson = !!order.delivery?.delivery_person
  const hasAssignPersonOnly = order.status === 'ASSIGNED' && !hasAssignedPerson && !order.courier_consignment
  // A delivery person can already be attached even while still PACKED (e.g.
  // assigned ahead of packing) — the raw "pick a person" form used to show
  // regardless, which looked broken (blank inputs next to an order that
  // already has someone assigned). Only show it when there's genuinely
  // nobody assigned yet.
  const hasDeliveryChoice = (order.status === 'PACKED' && !hasAssignedPerson) || hasAssignPersonOnly
  // Manual counterpart to what the courier webhook does automatically
  // (see CourierService._apply_courier_status_to_order's PICK action) — for
  // when a courier's tracking doesn't cleanly map to a pickup event, or the
  // order isn't going through a courier at all.
  const hasPickUpAction = order.status === 'ASSIGNED'
  const hasDispatchAction = order.status === 'ASSIGNED' || order.status === 'PICKED'
  const hasDeliverAction = order.status === 'ON_THE_WAY'
  // Reachable from ON_THE_WAY (courier reports a shortfall directly) or
  // from an already-DELIVERED order (the more common real case: full
  // delivery got recorded first, and the gap only surfaces once COD is
  // reconciled) — see partial_deliver() in order_service.py.
  const hasPartialDeliverAction = order.status === 'ON_THE_WAY' || order.status === 'DELIVERED'
  const hasReturnAction = order.status === 'DELIVERED'
  const hasExchangeAction = order.status === 'DELIVERED'
  const hasAnyAction = hasPayAction || hasStatusAction || hasCancelAction || hasDiscountAction
    || hasDeliveryChoice || hasPickUpAction || hasDispatchAction || hasDeliverAction || hasPartialDeliverAction || hasReturnAction
    || hasExchangeAction || !!order.courier_consignment

  if (!hasAnyAction) return null

  const doAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    try { await fn(); toast.success(successMsg) }
    catch (err: unknown) {
      const e = err as { data?: { errors?: { message_bn?: string; message_en?: string }; message?: string } }
      const errors = e.data?.errors
      const msg = locale === 'bn'
        ? (errors?.message_bn ?? e.data?.message ?? 'ব্যর্থ হয়েছে')
        : (errors?.message_en ?? e.data?.message ?? 'Action failed')
      toast.error(msg)
    }
  }

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold text-muted">{locale === 'bn' ? 'অ্যাকশন' : 'Actions'}</h2>

      {hasAssignedPerson && (
        <div className="bg-background rounded-xl p-3 text-sm flex items-center gap-2.5">
          <Avatar
            src={order.delivery?.delivery_person_avatar ?? null}
            name={order.delivery?.delivery_person_name_bn || order.delivery?.delivery_person_name_en || order.delivery?.delivery_person_email || '?'}
          />
          <div className="min-w-0">
            <p className="font-medium text-muted truncate">
              {locale === 'bn' ? 'ডেলিভারিম্যান নির্ধারিত: ' : 'Assigned to: '}
              {order.delivery?.delivery_person_name_bn || order.delivery?.delivery_person_name_en || order.delivery?.delivery_person_email}
            </p>
            {order.delivery?.delivery_person_phone && (
              <p className="text-xs text-muted">{order.delivery.delivery_person_phone}</p>
            )}
          </div>
        </div>
      )}

      {order.courier_consignment && (
        <div className="bg-background rounded-xl p-3 text-sm space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-muted">
              <Truck className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              {order.courier_consignment.provider_name}
            </span>
            <button
              disabled={refreshingCourier}
              onClick={() => doAction(
                () => refreshCourierStatus(orderId).unwrap(),
                locale === 'bn' ? 'স্ট্যাটাস আপডেট হয়েছে' : 'Status refreshed',
              )}
              className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${refreshingCourier ? 'animate-spin' : ''}`} />
              {locale === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>{locale === 'bn' ? 'ট্র্যাকিং কোড:' : 'Tracking code:'} <span className="font-mono text-muted">{order.courier_consignment.tracking_code || '—'}</span></span>
            <span>{locale === 'bn' ? 'স্ট্যাটাস:' : 'Status:'} <span className="font-medium text-muted">{order.courier_consignment.status || '—'}</span></span>
          </div>
          {order.courier_consignment.tracking_message && (
            <p className="text-xs text-muted">{order.courier_consignment.tracking_message}</p>
          )}
          {order.courier_consignment.tracking_url && (
            <a
              href={order.courier_consignment.tracking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400 hover:underline"
            >
              {locale === 'bn' ? 'কুরিয়ারে ট্র্যাক করুন' : 'Track on courier site'}
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {!!order.courier_consignment.events?.length && (
            <div className="pt-1.5 mt-1.5 border-t border-border space-y-1.5 max-h-40 overflow-y-auto">
              <p className="text-[11px] font-medium text-muted">
                {locale === 'bn' ? 'ওয়েবহুক লগ' : 'Webhook log'}
              </p>
              {order.courier_consignment.events.map(ev => (
                <div key={ev.id} className="text-xs">
                  <p className="text-muted">{ev.message || ev.status || '—'}</p>
                  <p className="text-[11px] text-muted">
                    {new Date(ev.created_at).toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US')}
                    {' · '}{ev.source}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-start gap-2">
        {order.payment_method === 'COD' && order.payment_status === 'UNPAID' && !['CANCELLED', 'RETURNED'].includes(order.status) && (
          <>
            <button
              disabled={loading}
              className="btn-primary text-sm bg-green-700 hover:bg-green-800"
              onClick={() => setShowPayModal(true)}
            >
              💵 {locale === 'bn' ? 'পেমেন্ট নিশ্চিত করুন' : 'Mark as Paid'}
            </button>
            {showPayModal && (
              <PaymentConfirmModal
                locale={locale}
                orderNumber={order.order_number}
                amount={`৳${Number(order.grand_total).toLocaleString()}`}
                loading={markingPaid}
                onCancel={() => setShowPayModal(false)}
                onConfirm={async () => {
                  await doAction(
                    () => markPaid(orderId).unwrap(),
                    locale === 'bn' ? 'পেমেন্ট নিশ্চিত হয়েছে' : 'Payment confirmed',
                  )
                  setShowPayModal(false)
                }}
              />
            )}
          </>
        )}
        {order.status === 'PENDING' && (
          <button disabled={loading} className="btn-primary text-sm"
            onClick={() => doAction(() => confirmOrder(orderId).unwrap(), locale === 'bn' ? 'নিশ্চিত হয়েছে' : 'Confirmed')}>
            {t('order.confirm')}
          </button>
        )}
        {order.status === 'CONFIRMED' && (
          <button disabled={loading} className="btn-primary text-sm"
            onClick={() => doAction(() => pack(orderId).unwrap(), locale === 'bn' ? 'প্যাক হয়েছে' : 'Packed')}>
            {t('order.pack')}
          </button>
        )}
        {hasDeliveryChoice && (
          <>
            <button disabled={loading} className="btn-primary text-sm" onClick={() => setShowAssignDeliveryModal(true)}>
              <Truck className="w-4 h-4 inline mr-1" /> {t('order.assignDelivery')}
            </button>
            {showAssignDeliveryModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
                <div className="bg-surface rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
                  <h2 className="text-lg font-bold text-body">{t('order.assignDelivery')}</h2>

                  {activeProviders.length > 0 && (
                    <div className="inline-flex rounded-lg border border-border p-0.5 w-fit">
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('internal')}
                        className={`px-3 py-1 text-xs rounded-md transition-colors ${deliveryMethod === 'internal' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-medium' : 'text-muted hover:text-muted'}`}
                      >
                        {locale === 'bn' ? 'নিজস্ব ডেলিভারি' : 'Internal Delivery'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('courier')}
                        className={`px-3 py-1 text-xs rounded-md transition-colors ${deliveryMethod === 'courier' ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-medium' : 'text-muted hover:text-muted'}`}
                      >
                        <Truck className="w-3 h-3 inline mr-1" /> {locale === 'bn' ? 'কুরিয়ার' : 'Courier'}
                      </button>
                    </div>
                  )}

                  {deliveryMethod === 'courier' && activeProviders.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {activeProviders.length > 1 && (
                        <select
                          value={courierProviderId || activeProviders[0].id}
                          onChange={e => setCourierProviderId(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-border text-sm focus:outline-none focus:border-amber-500"
                        >
                          {activeProviders.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      )}
                      <input
                        type="text"
                        value={courierNote}
                        onChange={e => setCourierNote(e.target.value)}
                        placeholder={locale === 'bn' ? 'বিশেষ নির্দেশনা (ঐচ্ছিক)' : 'Special instruction (optional)'}
                        autoComplete="off"
                        className="px-3 py-2.5 rounded-xl border border-border text-sm focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex gap-3 pt-1">
                        <button disabled={loading} className="btn-primary flex-1"
                          onClick={async () => {
                            await doAction(
                              () => sendToCourier({
                                orderId,
                                provider_id: courierProviderId ? Number(courierProviderId) : activeProviders[0].id,
                                note: courierNote || undefined,
                              }).unwrap(),
                              locale === 'bn' ? 'কুরিয়ারে পাঠানো হয়েছে' : 'Sent to courier',
                            )
                            setShowAssignDeliveryModal(false)
                          }}>
                          {sendingToCourier
                            ? <Loader2 className="w-4 h-4 inline mr-1 animate-spin" />
                            : <Truck className="w-4 h-4 inline mr-1" />}
                          {sendingToCourier ? (locale === 'bn' ? 'পাঠানো হচ্ছে...' : 'Sending...') : (locale === 'bn' ? 'কুরিয়ারে পাঠান' : 'Send to Courier')}
                        </button>
                        <button type="button" disabled={loading} onClick={() => setShowAssignDeliveryModal(false)} className="btn-secondary flex-1">
                          {t('common.cancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <DeliveryPersonDropdown
                        persons={deliveryPersons}
                        value={deliveryPersonId}
                        onChange={setDeliveryPersonId}
                        label={locale === 'bn' ? 'ডেলিভারিম্যান বেছে নিন (ঐচ্ছিক)' : 'Select delivery person (optional)'}
                      />
                      <input
                        type="text"
                        value={internalNote}
                        onChange={e => setInternalNote(e.target.value)}
                        placeholder={locale === 'bn' ? 'বিশেষ নির্দেশনা (ঐচ্ছিক)' : 'Special note (optional)'}
                        autoComplete="off"
                        className="px-3 py-2.5 rounded-xl border border-border text-sm focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex gap-3 pt-1">
                        <button disabled={loading} className="btn-primary flex-1"
                          onClick={async () => {
                            await doAction(
                              () => assign({
                                id: orderId,
                                delivery_person_id: deliveryPersonId || null,
                                note: internalNote || undefined,
                              }).unwrap(),
                              locale === 'bn' ? 'নির্ধারিত হয়েছে' : 'Assigned',
                            )
                            setShowAssignDeliveryModal(false)
                          }}>
                          {assigning && <Loader2 className="w-4 h-4 inline mr-1 animate-spin" />}
                          {t('order.assignDelivery')}
                        </button>
                        <button type="button" disabled={loading} onClick={() => setShowAssignDeliveryModal(false)} className="btn-secondary flex-1">
                          {t('common.cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
        {hasPickUpAction && (
          <button disabled={loading} className="btn-secondary text-sm"
            onClick={() => doAction(
              () => pickUp(orderId).unwrap(),
              locale === 'bn' ? 'পিকআপ হয়েছে হিসেবে চিহ্নিত হয়েছে' : 'Marked as picked up',
            )}>
            {pickingUp
              ? <Loader2 className="w-4 h-4 inline mr-1 animate-spin" />
              : '📤 '}
            {pickingUp ? (locale === 'bn' ? 'হচ্ছে...' : 'Marking...') : (locale === 'bn' ? 'পিকআপ হয়েছে' : 'Mark as Picked Up')}
          </button>
        )}
        {hasDispatchAction && (
          <button disabled={loading} className="btn-primary text-sm"
            onClick={() => doAction(
              () => dispatch(orderId).unwrap(),
              locale === 'bn' ? 'পথে বের হয়েছে' : 'Marked as On the Way',
            )}>
            {dispatching
              ? <Loader2 className="w-4 h-4 inline mr-1 animate-spin" />
              : '🚴 '}
            {dispatching ? (locale === 'bn' ? 'হচ্ছে...' : 'Starting...') : (locale === 'bn' ? 'পথে বের করুন' : 'Start Delivery')}
          </button>
        )}
        {hasDeliverAction && (
          <>
            <button disabled={loading} className="btn-primary text-sm" onClick={() => setShowDeliverModal(true)}>
              ✅ {locale === 'bn' ? 'ডেলিভারি সম্পন্ন' : 'Mark as Delivered'}
            </button>
            {showDeliverModal && (
              <ConfirmModal
                icon={<CheckCircle2 className="w-6 h-6 text-green-500 dark:text-green-400" />}
                title={locale === 'bn' ? 'ডেলিভারি নিশ্চিত করুন?' : 'Confirm delivery?'}
                description={locale === 'bn' ? 'পণ্যটি সফলভাবে গ্রাহকের কাছে পৌঁছে দেওয়া হয়েছে?' : 'Has the order been successfully delivered to the customer?'}
                confirmLabel={locale === 'bn' ? 'হ্যাঁ, ডেলিভারি হয়েছে' : 'Yes, Delivered'}
                cancelLabel={locale === 'bn' ? 'ফিরে যান' : 'Go Back'}
                confirmClassName="flex-1 bg-green-700 hover:bg-green-800 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                loading={delivering}
                onCancel={() => setShowDeliverModal(false)}
                onConfirm={async () => {
                  await doAction(() => deliver(orderId).unwrap(), locale === 'bn' ? 'ডেলিভারি সম্পন্ন হয়েছে' : 'Marked as delivered')
                  setShowDeliverModal(false)
                }}
              />
            )}
          </>
        )}
        {hasPartialDeliverAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowPartialDeliverModal(true)}>
              📦 {locale === 'bn' ? 'আংশিক ডেলিভারি' : 'Partial Delivery'}
            </button>
            {showPartialDeliverModal && (
              <PartialDeliverModal
                order={order}
                locale={locale}
                loading={partiallyDelivering}
                onCancel={() => setShowPartialDeliverModal(false)}
                onConfirm={async (items, noteBn) => {
                  await doAction(
                    () => partialDeliver({ id: orderId, items, note_bn: noteBn }).unwrap(),
                    locale === 'bn' ? 'আংশিক ডেলিভারি চিহ্নিত হয়েছে' : 'Marked as partially delivered',
                  )
                  setShowPartialDeliverModal(false)
                }}
              />
            )}
          </>
        )}
        {hasReturnAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowReturnModal(true)}>
              ↩ {locale === 'bn' ? 'ফেরত' : 'Mark as Returned'}
            </button>
            {showReturnModal && (
              <ConfirmModal
                icon={<Undo2 className="w-6 h-6 text-amber-500 dark:text-amber-400" />}
                title={locale === 'bn' ? 'ফেরত নিশ্চিত করুন?' : 'Confirm return?'}
                description={locale === 'bn' ? 'এই অর্ডারটি ফেরত হিসেবে চিহ্নিত হবে।' : 'This order will be marked as returned.'}
                confirmLabel={locale === 'bn' ? 'হ্যাঁ, ফেরত দিন' : 'Yes, Return'}
                cancelLabel={locale === 'bn' ? 'ফিরে যান' : 'Go Back'}
                confirmClassName="flex-1 bg-amber-600 hover:bg-amber-600 text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                loading={returning}
                onCancel={() => setShowReturnModal(false)}
                onConfirm={async () => {
                  await doAction(() => returnOrd({ id: orderId }).unwrap(), locale === 'bn' ? 'ফেরত দেওয়া হয়েছে' : 'Marked as returned')
                  setShowReturnModal(false)
                }}
              />
            )}
          </>
        )}
        {hasExchangeAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm inline-flex items-center gap-1" onClick={() => setShowExchangeModal(true)}>
              <RefreshCcw className="w-3.5 h-3.5" /> {locale === 'bn' ? 'বিনিময়' : 'Exchange'}
            </button>
            {showExchangeModal && (
              <ExchangeModal
                order={order}
                locale={locale}
                loading={exchanging}
                onCancel={() => setShowExchangeModal(false)}
                onConfirm={async payload => {
                  await doAction(
                    () => createExchange({ id: orderId, ...payload }).unwrap(),
                    locale === 'bn' ? 'বিনিময় তৈরি হয়েছে' : 'Exchange created',
                  )
                  setShowExchangeModal(false)
                }}
              />
            )}
          </>
        )}
        {hasDiscountAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowDiscountModal(true)}>
              🏷️ {locale === 'bn' ? 'ছাড় প্রয়োগ করুন' : 'Apply Discount'}
            </button>
            {showDiscountModal && (
              <ApplyDiscountModal
                locale={locale}
                orderNumber={order.order_number}
                subtotal={Number(order.subtotal)}
                deliveryCharge={Number(order.delivery_charge)}
                loading={discounting}
                onCancel={() => setShowDiscountModal(false)}
                onConfirm={async (discountType, discountValue) => {
                  await doAction(
                    () => applyDiscount({ id: orderId, discount_type: discountType, discount_value: discountValue }).unwrap(),
                    locale === 'bn' ? 'ছাড় প্রয়োগ হয়েছে' : 'Discount applied',
                  )
                  setShowDiscountModal(false)
                }}
              />
            )}
          </>
        )}
        {hasWaiveDeliveryAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowWaiveDeliveryModal(true)}>
              🚚 {locale === 'bn' ? 'ডেলিভারি চার্জ মওকুফ করুন' : 'Waive Delivery Charge'}
            </button>
            {showWaiveDeliveryModal && (
              <ConfirmModal
                title={locale === 'bn' ? 'ডেলিভারি চার্জ মওকুফ করবেন?' : 'Waive the delivery charge?'}
                description={locale === 'bn' ? 'এই অর্ডারের ডেলিভারি ফ্রি করা হবে। এটি পূর্বাবস্থায় ফেরানো যাবে না।' : 'Delivery on this order will be made free. This cannot be undone.'}
                confirmLabel={locale === 'bn' ? 'হ্যাঁ, মওকুফ করুন' : 'Yes, Waive It'}
                cancelLabel={locale === 'bn' ? 'ফিরে যান' : 'Go Back'}
                loading={waivingDelivery}
                onCancel={() => setShowWaiveDeliveryModal(false)}
                onConfirm={async () => {
                  await doAction(() => waiveDelivery({ id: orderId }).unwrap(), locale === 'bn' ? 'ডেলিভারি চার্জ মওকুফ হয়েছে' : 'Delivery charge waived')
                  setShowWaiveDeliveryModal(false)
                }}
              />
            )}
          </>
        )}
        {hasRestoreDeliveryAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowRestoreDeliveryModal(true)}>
              🚚 {locale === 'bn' ? 'ডেলিভারি চার্জ যোগ করুন' : 'Add Delivery Charge'}
            </button>
            {showRestoreDeliveryModal && (
              <ConfirmModal
                title={locale === 'bn' ? 'ডেলিভারি চার্জ যোগ করবেন?' : 'Add the delivery charge?'}
                description={locale === 'bn' ? 'এই অর্ডারের প্রকৃত ওজন ও অঞ্চল অনুযায়ী ডেলিভারি চার্জ যোগ করা হবে, ফ্রি-ডেলিভারি সীমা উপেক্ষা করে।' : "This order's actual weight and zone will be used to add a delivery charge, overriding the free-delivery threshold."}
                confirmLabel={locale === 'bn' ? 'হ্যাঁ, যোগ করুন' : 'Yes, Add It'}
                cancelLabel={locale === 'bn' ? 'ফিরে যান' : 'Go Back'}
                loading={restoringDelivery}
                onCancel={() => setShowRestoreDeliveryModal(false)}
                onConfirm={async () => {
                  await doAction(() => restoreDelivery({ id: orderId }).unwrap(), locale === 'bn' ? 'ডেলিভারি চার্জ যোগ হয়েছে' : 'Delivery charge added')
                  setShowRestoreDeliveryModal(false)
                }}
              />
            )}
          </>
        )}
        {hasChangeZoneAction && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowZoneModal(true)}>
              📍 {locale === 'bn' ? 'ডেলিভারি অঞ্চল পরিবর্তন' : 'Change Delivery Zone'}
            </button>
            {showZoneModal && (
              <ChangeDeliveryZoneModal
                locale={locale}
                orderNumber={order.order_number}
                weightKg={order.estimated_weight_kg ? Number(order.estimated_weight_kg) : null}
                currentCharge={Number(order.delivery_charge)}
                loading={changingZone}
                onCancel={() => setShowZoneModal(false)}
                onConfirm={async zone => {
                  await doAction(() => changeZone({ id: orderId, zone }).unwrap(), locale === 'bn' ? 'ডেলিভারি অঞ্চল আপডেট হয়েছে' : 'Delivery zone updated')
                  setShowZoneModal(false)
                }}
              />
            )}
          </>
        )}
        {!['ASSIGNED', 'PICKED', 'ON_THE_WAY', 'DELIVERED', 'RETURNED', 'CANCELLED'].includes(order.status) && (
          <>
            <button disabled={loading} className="btn-secondary text-sm" onClick={() => setShowCancelModal(true)}>
              {t('order.cancel')}
            </button>
            {showCancelModal && (
              <CancelConfirmModal locale={locale} orderNumber={order.order_number}
                loading={cancelling}
                onCancel={() => setShowCancelModal(false)}
                onConfirm={async () => {
                  await doAction(() => cancel({ id: orderId }).unwrap(), locale === 'bn' ? 'বাতিল হয়েছে' : 'Cancelled')
                  setShowCancelModal(false)
                }} />
            )}
          </>
        )}
      </div>
    </div>
  )
}
