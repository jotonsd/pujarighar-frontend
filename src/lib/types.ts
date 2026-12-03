export interface Permission {
  id: string
  module: string
  action: 'view' | 'create' | 'edit' | 'delete'
  label_bn: string
  label_en: string
}

export interface Role {
  id: string
  name_bn: string
  name_en: string
  code: string | null
  is_system: boolean
  permissions: Permission[]
  user_count?: number
  created_at?: string
}

export type Locale = 'bn' | 'en'
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PACKED' | 'ASSIGNED' | 'PICKED' | 'ON_THE_WAY' | 'DELIVERED' | 'PARTIALLY_DELIVERED' | 'RETURNED' | 'EXCHANGED' | 'CANCELLED'
export type OrderSource = 'WEBSITE' | 'MOBILE_APP' | 'AI_CHATBOT' | 'POS'

// ─── Shipping ────────────────────────────────────────────────────────────────

export interface ShippingAddress {
  id: string
  label: string
  full_name_bn: string
  full_name_en: string
  phone: string
  address_bn: string
  address_en: string
  district: string
  thana: string
  post_code: string
  is_default: boolean
  created_at: string
  updated_at: string
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface AuthTokens {
  access: string
  refresh: string
}

export interface AuthResponse extends AuthTokens {
  user: User
}

// ─── User ────────────────────────────────────────────────────────────────────

export interface Profile {
  full_name_bn: string
  full_name_en: string
  avatar: string | null
  address_bn: string
  address_en: string
  district: string
  thana: string
  post_code: string
  cashback_balance: string
  notify_marketing: boolean
  notify_new_product: boolean
  notify_new_package: boolean
  notify_offers: boolean
  created_at: string
  updated_at: string
}

export interface NavLinkItem {
  type: 'link'
  href: string
  icon: string
  label_bn: string
  label_en: string
}

export interface NavLeafItem {
  href: string
  icon: string
  label_bn: string
  label_en: string
}

export interface NavSubGroupItem {
  type: 'group'
  icon: string
  label_bn: string
  label_en: string
  items: NavLeafItem[]
}

export type NavGroupChild = NavLeafItem | NavSubGroupItem

export interface NavGroupItem {
  type: 'group'
  icon: string
  label_bn: string
  label_en: string
  items: NavGroupChild[]
  /** Frontend-only marker for synthetic groups (e.g. the Category dropdown,
   *  built client-side from live category data) that need different mobile
   *  rendering than the backend-driven admin nav groups. */
  id?: string
}

export type NavItem = NavLinkItem | NavGroupItem

export interface User {
  id: string
  email: string
  phone: string
  role: Role
  preferred_language: Locale
  is_active: boolean
  date_joined: string
  referral_code: string
  registered_via: 'WEBSITE' | 'MOBILE_APP'
  signup_provider: 'MANUAL' | 'GOOGLE' | 'FACEBOOK'
  profile: Profile
  nav_menu?: NavItem[]
  permissions?: string[]
}

// ─── Product ─────────────────────────────────────────────────────────────────

export interface Category {
  id: string
  name_bn: string
  name_en: string
  name: string
  slug: string
  parent: string | null
  icon: string
  order: number
  is_active: boolean
  created_at: string
  seo_title_bn: string
  seo_title_en: string
  meta_description_bn: string
  meta_description_en: string
  description_bn: string
  description_en: string
}

export interface Brand {
  id: string
  name_bn: string
  name_en: string
  slug: string
  logo: string | null
  is_active: boolean
  created_at: string
}

export interface ProductImage {
  id: string
  image: string
  alt_bn: string
  alt_en: string
  order: number
  visual_value: string | null
  visual_value_bn: string
  visual_value_en: string
}

export interface VariantAttributeType {
  id: string
  name_bn: string
  name_en: string
  code: string
  has_bilingual_values: boolean
  is_active: boolean
}

export interface VariantAttributeValue {
  id: string
  attribute_type: string
  attribute_type_code: string
  value_bn: string
  value_en: string
  is_active: boolean
}

export interface ProductVariantAttributeValue {
  attribute_type_code: string
  attribute_type_name_bn: string
  attribute_type_name_en: string
  value_id: string
  value_bn: string
  value_en: string
}

export interface ProductVariant {
  id: string
  product: string
  sku_suffix: string
  price_override: string | null
  effective_price: string
  stock_on_hand: string
  is_active: boolean
  label_bn: string
  label_en: string
  attribute_values: ProductVariantAttributeValue[]
  qr_printed_count: number
}

export interface PackageItem {
  id: string
  component_id: string
  component_name_bn: string
  component_name_en: string
  component_sku: string
  component_image: string | null
  quantity: string
  unit_price: string
}

export interface Product {
  id: string
  slug: string
  name_bn: string
  name_en: string
  name: string
  description_bn: string
  description_en: string
  description: string
  sku: string
  category: string
  category_name: string
  category_name_bn: string
  category_name_en: string
  brand: string | null
  brand_name_bn: string | null
  brand_name_en: string | null
  unit_price: string
  cost_price: string
  unit_bn: string
  unit_en: string
  unit: string
  weight_kg: string | null
  is_package: boolean
  discount_type: 'NONE' | 'PERCENTAGE' | 'FLAT'
  discount_value: string
  effective_price: string
  original_price: string
  active_discount_type: 'PERCENTAGE' | 'FLAT' | null
  active_discount_value: string | null
  has_free_delivery: boolean
  is_active: boolean
  badges: ProductBadge[]
  stock_on_hand: string
  qr_printed_count: number
  images: ProductImage[]
  package_items: PackageItem[]
  variants: ProductVariant[]
  variant_attribute_types: string[]
  visual_attribute_type_code: string | null
  average_rating: number | null
  review_count: number
  // Only present on the admin Product List fetch (include_inactive=true)
  // — null everywhere else (storefront/detail), since it's not computed there.
  can_delete?: boolean | null
  seo_title_bn: string
  seo_title_en: string
  meta_description_bn: string
  meta_description_en: string
  focus_keyword: string
  canonical_url: string
  created_at: string
  updated_at: string
}

export type ProductBadge = 'new' | 'trendy' | 'flash_sale'

export interface BlogPost {
  id: string
  slug: string
  title_bn: string
  title_en: string
  seo_title_bn: string
  seo_title_en: string
  meta_description_bn: string
  meta_description_en: string
  focus_keyword: string
  canonical_url: string
  body_bn: string
  body_en: string
  cover_image: string | null
  is_active: boolean
  published_at: string | null
  created_by: string | null
  created_by_email: string | null
  created_at: string
  updated_at: string
}

export interface Supplier {
  id: string
  name_bn: string
  name_en: string
  phone: string
  address: string
  is_active: boolean
  created_at: string
  total_credit: string
  total_paid: string
  total_balance: string
}

export interface SupplierPayment {
  id: string
  supplier: string
  supplier_name: string
  amount: string
  paid_date: string
  note: string
  created_by: string
  created_by_email: string
  created_at: string
}

export interface Partner {
  id: string
  name_bn: string
  name_en: string
  equity_percentage: string
  invested_amount: string
  is_active: boolean
  created_at: string
  total_share: string
  total_paid: string
  total_balance: string
}

export interface PartnerProfitPayment {
  id: string
  partner: string
  partner_name: string
  year: number
  month: number
  total_profit: string
  share_amount: string
  paid_amount: string
  balance: string
  paid_date: string | null
  note: string
  created_at: string
}

export interface PartnerPaymentsData {
  payments: PartnerProfitPayment[]
  total_share: string
  total_paid: string
}

export interface EquityShare {
  partner_id: string
  name_bn: string
  name_en: string
  percentage: string
  share_amount: string
}

export interface LoanInvestor {
  id: string
  name_bn: string
  name_en: string
  phone: string
  principal: string
  interest_rate: string
  loan_date: string
  due_date: string | null
  is_active: boolean
  note: string
  created_at: string
  total_interest_paid: string
  total_principal_paid: string
  remaining_principal: string
}

export interface LoanPayment {
  id: string
  loan: string
  loan_name: string
  payment_type: 'INTEREST' | 'PRINCIPAL'
  amount: string
  paid_date: string
  note: string
  created_at: string
}

export interface LoanPaymentsData {
  loan: LoanInvestor
  payments: LoanPayment[]
  total_interest: string
  total_principal: string
  remaining_principal: string
}

export interface StockMovement {
  id: string
  product: string
  variant: string | null
  variant_label_bn: string
  variant_label_en: string
  movement_type: 'PURCHASE' | 'SALE' | 'RETURN' | 'ADJUSTMENT' | 'SUPPLIER_RETURN'
  quantity: string
  unit_cost: string
  supplier: string | null
  supplier_name: string
  supplier_display: string
  payment_method: 'CASH' | 'CREDIT'
  reference_id: string | null
  note_bn: string
  note_en: string
  created_by: string
  created_by_email: string
  created_at: string
}

// ─── Cart ────────────────────────────────────────────────────────────────────

export interface CartPackageItem {
  component_name_bn: string
  component_name_en: string
  quantity: string
}

export interface CartItem {
  id: string
  product: string
  product_name_bn: string
  product_name_en: string
  variant: string | null
  variant_label_bn: string
  variant_label_en: string
  unit_price: string
  original_unit_price: string
  quantity: string
  line_total: string
  stock_on_hand: string
  is_package: boolean
  package_items: CartPackageItem[]
  product_image: string | null
}

export interface Cart {
  id: string
  items: CartItem[]
  subtotal: string
  discount_amount: string
  item_count: number
  weight_kg: string
  all_free_delivery: boolean
}

// ─── Order Tracking (public) ─────────────────────────────────────────────────

export interface DeliveryInfo {
  name_bn: string
  name_en: string
  phone: string
  avatar: string | null
  assigned_at: string | null
  picked_up_at: string | null
  delivered_at: string | null
}

export interface OrderTracking {
  order_number: string
  status: OrderStatus
  status_label_bn: string
  status_label_en: string
  payment_method: 'COD' | 'ONLINE'
  payment_status: 'UNPAID' | 'PAID'
  payment_method_label_bn: string
  payment_method_label_en: string
  shipping_name_bn: string
  shipping_name_en: string
  shipping_phone: string
  shipping_address_bn: string
  shipping_district: string
  shipping_thana: string
  grand_total: string
  created_at: string
  delivery_info: DeliveryInfo | null
  courier_tracking_url: string | null
  is_courier: boolean
  timeline: StatusLogEntry[]
  exchanged_to: ExchangedFromRef | null
}

// ─── Order ───────────────────────────────────────────────────────────────────

export interface OrderPackageItem {
  component_name_bn: string
  component_name_en: string
  component_sku: string
  quantity: string
}

export interface SalesOrderItem {
  id: string
  product: string
  product_name_bn: string
  product_name_en: string
  product_image: string | null
  variant: string | null
  variant_label_bn: string
  variant_label_en: string
  original_unit_price: string | null
  unit_price: string
  quantity: string
  line_total: string
  is_package: boolean
  package_items: OrderPackageItem[]
}

export interface StatusLogEntry {
  id: string
  from_status: string
  to_status: string
  to_status_label: string
  to_status_label_en: string
  changed_by: string
  changed_by_email: string
  changed_at: string
  note_bn: string
  note_en: string
}

export interface DeliveryAssignment {
  id: string
  delivery_person: string | null
  delivery_person_email: string
  delivery_person_phone: string
  delivery_person_name: string
  delivery_person_name_bn: string
  delivery_person_name_en: string
  delivery_person_avatar: string | null
  assigned_at: string
  picked_up_at: string | null
  delivered_at: string | null
  tracking_note: string
}

export interface ExchangeSummary {
  id: string
  new_order_id: string
  new_order_number: string
  returned_value: string
  created_at: string
}

export interface ExchangedFromRef {
  id: string
  order_number: string
}

export interface SalesOrder {
  id: string
  order_number: string
  customer: string
  customer_email: string
  is_guest: boolean
  status: OrderStatus
  status_label: string
  source: OrderSource
  payment_method: 'COD' | 'ONLINE'
  payment_status: 'UNPAID' | 'PAID'
  shipping_name_bn: string
  shipping_name_en: string
  shipping_phone: string
  shipping_address_bn: string
  shipping_address_en: string
  shipping_district: string
  shipping_thana: string
  shipping_post_code: string
  subtotal: string
  discount_amount: string
  tax_amount: string
  delivery_charge: string
  gateway_charge_amount?: string
  estimated_weight_kg: string | null
  grand_total: string
  cashback_used: string
  cashback_amount: string
  promo_code_used: string
  mobile_app_discount_amount: string
  first_order_discount_amount: string
  notes_bn: string
  notes_en: string
  items: SalesOrderItem[]
  delivery: DeliveryAssignment | null
  courier_consignment: CourierConsignment | null
  exchanges: ExchangeSummary[]
  exchanged_from: ExchangedFromRef | null
  // Admin-only — null for every other role (customer, warehouse, delivery)
  // viewing this same order, even though they hit the same serializer.
  net_profit?: string | null
  created_at: string
  updated_at: string
}

// ─── Courier ──────────────────────────────────────────────────────────────────

export interface CourierProvider {
  id: number
  code: string
  name: string
  base_url: string
  is_active: boolean
  store_id?: string
  webhook_verification_secret?: string
  cod_fee_percent?: string
  has_api_key: boolean
  has_secret_key: boolean
  has_webhook_secret: boolean
  has_username: boolean
  has_password: boolean
  logo: string | null
  webhook_secret?: string // present only right after creation
}

// Public, checkout-facing view of an active courier provider
export interface DeliveryPartner {
  id: number
  code: string
  name: string
  logo: string | null
}

export interface CourierTrackingEvent {
  id: string
  status: string
  message: string
  source: 'WEBHOOK' | 'POLL'
  created_at: string
}

export interface CourierConsignment {
  id: string
  order_id: string
  order_number: string
  provider: string
  provider_code: string
  provider_name: string
  consignment_id: string
  tracking_code: string
  status: string
  cod_amount: string
  delivery_charge: string
  weight: string | null
  tracking_message: string
  tracking_url: string | null
  created_at: string
  updated_at: string
  events: CourierTrackingEvent[]
}

export interface CourierReturnRequest {
  id: string
  consignment: string
  order_number: string
  tracking_code: string
  provider_request_id: string
  reason: string
  status: string
  created_at: string
  updated_at: string
}

// ─── Accounting ───────────────────────────────────────────────────────────────

export interface Account {
  id: string
  code: string
  name_bn: string
  name_en: string
  account_type: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE'
  parent: string | null
  is_active: boolean
}

export interface JournalLine {
  id: string
  account: string
  account_code: string
  account_name_bn: string
  account_name_en: string
  debit: string
  credit: string
  memo_bn: string
  memo_en: string
}

export interface JournalEntry {
  id: string
  entry_number: string
  reference_type: string
  reference_id: string | null
  description_bn: string
  description_en: string
  created_by: string
  created_by_email: string
  created_at: string
  is_posted: boolean
  lines: JournalLine[]
  total_debit: string
  total_credit: string
  is_balanced: boolean
}

// ─── Bayna Booking ───────────────────────────────────────────────────────────

export type BaynaServiceType = 'PUJARI' | 'DHAKI' | 'MURTI'
export type BaynaStatus = 'PENDING' | 'CONTACTED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'

export interface BaynaBooking {
  id: string
  service_type: BaynaServiceType
  event_date: string
  name: string
  phone: string
  email: string
  location: string
  description: string
  status: BaynaStatus
  admin_notes: string
  created_at: string
  updated_at: string
}

// ─── Review ──────────────────────────────────────────────────────────────────

export interface Review {
  id: string
  product_id: string
  product_name_bn: string
  product_name_en: string
  order: string
  user: string
  user_name: string
  rating: 1 | 2 | 3 | 4 | 5
  comment: string
  is_approved: boolean
  created_at: string
}

// ─── API envelope ────────────────────────────────────────────────────────────

export interface ApiMeta {
  page?: number
  total?: number
  total_pages?: number
  page_size?: number
  locale?: string
}

export interface ApiResponse<T> {
  data: T
  meta: ApiMeta
}

export interface ApiError {
  error: {
    code: string
    message_bn: string
    message_en: string
    details?: unknown
  }
}
