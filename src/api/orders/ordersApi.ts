import { baseApi } from '@/api/baseApi'
import { SalesOrder, StatusLogEntry, ApiMeta, OrderTracking } from '@/lib/types'

interface OrderListResponse { data: SalesOrder[]; pagination: ApiMeta }

export interface RecentShipping {
  name_bn: string
  name_en: string
  phone: string
  address_bn: string
  address_en: string
  district: string
  thana: string
  post_code: string
}

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({

    getOrders: build.query<OrderListResponse, { page?: number; page_size?: number; status?: string; payment_status?: string; order_number?: string; phone?: string; name?: string; source?: string; from?: string; to?: string; out_of_stock?: string }>({
      query: ({ page = 1, page_size, status = '', payment_status = '', order_number = '', phone = '', name = '', source = '', from = '', to = '', out_of_stock = '' } = {}) => {
        const p = new URLSearchParams({ page: String(page) })
        if (page_size)      p.set('page_size', String(page_size))
        if (status)         p.set('status', status)
        if (payment_status) p.set('payment_status', payment_status)
        if (order_number)   p.set('order_number', order_number)
        if (phone)          p.set('phone', phone)
        if (name)           p.set('name', name)
        if (source)         p.set('source', source)
        if (from)           p.set('from', from)
        if (to)             p.set('to', to)
        if (out_of_stock)   p.set('out_of_stock', '1')
        return `/api/orders/?${p}`
      },
      providesTags: ['Orders'],
    }),

    getOrder: build.query<SalesOrder, string>({
      query: (id) => `/api/orders/${id}/`,
      transformResponse: (res: { data: SalesOrder }) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'Order', id }],
    }),

    getOrderTracking: build.query<OrderTracking, string>({
      query: (id) => `/api/orders/${id}/tracking/`,
      transformResponse: (res: { data: OrderTracking }) => res.data,
    }),

    getOrderStatusLog: build.query<StatusLogEntry[], string>({
      query: (id) => `/api/orders/${id}/status-log/`,
      transformResponse: (res: { data: StatusLogEntry[] }) => res.data,
      providesTags: (_r, _e, id) => [{ type: 'OrderLogs', id }],
    }),

    confirmOrder: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/confirm/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    packOrder: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/pack/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    assignDelivery: build.mutation<SalesOrder, { id: string; delivery_person_id: string | null; weight?: number; note?: string }>({
      query: ({ id, delivery_person_id, weight, note }) => ({
        url: `/api/orders/${id}/assign-delivery/`,
        method: 'POST',
        body: { delivery_person_id: delivery_person_id || null, ...(weight && { weight }), ...(note && { note }) },
      }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    pickUpOrder: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/pick-up/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    dispatchOrder: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/dispatch/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    deliverOrder: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/deliver/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    returnOrder: build.mutation<SalesOrder, { id: string; note_bn?: string; note_en?: string }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/return/`, method: 'POST', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    partialDeliverOrder: build.mutation<SalesOrder, {
      id: string
      items: { item_id: string; quantity: number }[]
      note_bn?: string
      note_en?: string
    }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/partial-deliver/`, method: 'POST', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    cancelOrder: build.mutation<SalesOrder, { id: string; note_bn?: string; note_en?: string }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/cancel/`, method: 'POST', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    // Lets a customer pay online for their own still-UNPAID order (e.g.
    // chose COD, changed their mind) — see order_views.pay_order.
    payOrder: build.mutation<{ gateway_url: string }, string>({
      query: (id) => ({ url: `/api/orders/${id}/pay/`, method: 'POST', body: {} }),
      transformResponse: (res: { data: { gateway_url: string } }) => res.data,
    }),

    markCodPaid: build.mutation<SalesOrder, string>({
      query: (id) => ({ url: `/api/orders/${id}/mark-cod-paid/`, method: 'POST' }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, id) => ['Orders', { type: 'Order', id }],
    }),

    applyDiscount: build.mutation<SalesOrder, { id: string; discount_type: 'PERCENTAGE' | 'FLAT'; discount_value: number }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/apply-discount/`, method: 'POST', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    lookupRecentOrderByPhone: build.query<RecentShipping, string>({
      query: (phone) => `/api/orders/lookup-by-phone/?phone=${encodeURIComponent(phone)}`,
      transformResponse: (res: { data: RecentShipping }) => res.data,
    }),

    waiveDeliveryCharge: build.mutation<SalesOrder, { id: string }>({
      query: ({ id }) => ({ url: `/api/orders/${id}/waive-delivery/`, method: 'POST' }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    restoreDeliveryCharge: build.mutation<SalesOrder, { id: string }>({
      query: ({ id }) => ({ url: `/api/orders/${id}/restore-delivery/`, method: 'POST' }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    changeDeliveryZone: build.mutation<SalesOrder, { id: string; zone: 'inside' | 'outside' }>({
      query: ({ id, zone }) => ({ url: `/api/orders/${id}/change-delivery-zone/`, method: 'POST', body: { zone } }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    createExchange: build.mutation<{ original_order: SalesOrder; new_order: SalesOrder }, {
      id: string
      returned_items: { item_id: string; quantity: number }[]
      replacement_items: { product_id: string; quantity: number }[]
      delivery_charge_waived?: boolean
      discount_type?: 'PERCENTAGE' | 'FLAT'
      discount_value?: number
      note_bn?: string
      note_en?: string
    }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/exchange/`, method: 'POST', body }),
      transformResponse: (res: { data: { original_order: SalesOrder; new_order: SalesOrder } }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }, { type: 'OrderLogs', id }],
    }),

    updateShipping: build.mutation<SalesOrder, { id: string; shipping_name_bn?: string; shipping_name_en?: string; shipping_phone?: string; shipping_address_bn?: string; shipping_address_en?: string; shipping_district?: string; shipping_thana?: string; shipping_post_code?: string }>({
      query: ({ id, ...body }) => ({ url: `/api/orders/${id}/update-shipping/`, method: 'PATCH', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    detectShippingLocation: build.mutation<{ district: string; thana: string; post_code: string; formatted_address: string }, string>({
      query: id => ({ url: `/api/orders/${id}/detect-shipping-location/`, method: 'POST' }),
      transformResponse: (res: { data: { district: string; thana: string; post_code: string; formatted_address: string } }) => res.data,
    }),

    addOrderItem: build.mutation<SalesOrder, { id: string; product_id: string; quantity: number; variant_id?: string }>({
      query: ({ id, product_id, quantity, variant_id }) => ({ url: `/api/orders/${id}/items/add/`, method: 'POST', body: { product_id, quantity, variant_id } }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    updateOrderItemQuantity: build.mutation<SalesOrder, { id: string; item_id: string; quantity?: number; unit_price?: number }>({
      query: ({ id, item_id, quantity, unit_price }) => ({
        url: `/api/orders/${id}/items/${item_id}/update/`,
        method: 'PATCH',
        body: { ...(quantity !== undefined && { quantity }), ...(unit_price !== undefined && { unit_price }) },
      }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    deleteOrderItem: build.mutation<SalesOrder, { id: string; item_id: string }>({
      query: ({ id, item_id }) => ({ url: `/api/orders/${id}/items/${item_id}/delete/`, method: 'DELETE' }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: (_r, _e, { id }) => ['Orders', { type: 'Order', id }],
    }),

    trackByOrderNumber: build.query<OrderTracking, { order_number: string; phone: string }>({
      query: ({ order_number, phone }) =>
        `/api/orders/track/?order_number=${encodeURIComponent(order_number)}&phone=${encodeURIComponent(phone)}`,
      transformResponse: (res: { data: OrderTracking }) => res.data,
    }),

    posCreateOrder: build.mutation<SalesOrder, {
      items: { product_id: string; quantity: string; variant_id?: string }[]
      name_bn: string; phone: string; address_bn: string
      district?: string; thana?: string; post_code?: string
      notes_bn?: string; email?: string
      apply_delivery?: boolean
      delivery_zone?: 'inside' | 'outside'
      customer_id?: string
      discount_type?: 'NONE' | 'PERCENTAGE' | 'FLAT'
      discount_value?: number
    }>({
      query: (body) => ({ url: '/api/orders/pos-create/', method: 'POST', body }),
      transformResponse: (res: { data: SalesOrder }) => res.data,
      invalidatesTags: ['Orders'],
    }),

  }),
  overrideExisting: false,
})

export const {
  useGetOrdersQuery,
  useGetOrderQuery,
  useGetOrderTrackingQuery,
  useGetOrderStatusLogQuery,
  useConfirmOrderMutation,
  usePackOrderMutation,
  useAssignDeliveryMutation,
  usePickUpOrderMutation,
  useDispatchOrderMutation,
  useDeliverOrderMutation,
  usePartialDeliverOrderMutation,
  useReturnOrderMutation,
  useCancelOrderMutation,
  usePayOrderMutation,
  useMarkCodPaidMutation,
  useApplyDiscountMutation,
  useWaiveDeliveryChargeMutation,
  useRestoreDeliveryChargeMutation,
  useChangeDeliveryZoneMutation,
  useCreateExchangeMutation,
  useLookupRecentOrderByPhoneQuery,
  useUpdateShippingMutation,
  useDetectShippingLocationMutation,
  useAddOrderItemMutation,
  useUpdateOrderItemQuantityMutation,
  useDeleteOrderItemMutation,
  usePosCreateOrderMutation,
  useTrackByOrderNumberQuery,
} = ordersApi
