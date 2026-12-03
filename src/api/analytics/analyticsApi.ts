import { baseApi } from '@/api/baseApi'

export interface GoogleStatus {
  is_connected: boolean
  ga4_property_id: string
  ga4_property_name: string
  gsc_site_url: string
  connected_at: string | null
  has_selection: boolean
}

export interface Ga4Property {
  property_id: string
  display_name: string
  account_name: string
}

export interface GscSite {
  site_url: string
  permission_level: string
}

export interface GoogleProperties {
  ga4_properties: Ga4Property[]
  gsc_sites: GscSite[]
}

export interface DateRangeParams {
  from: string
  to: string
}

export interface TrafficDailyPoint {
  date: string
  sessions: number
  total_users: number
  new_users: number
}

export interface TrafficSource {
  source: string
  sessions: number
}

export interface CountryBreakdown {
  country: string
  sessions: number
}

export interface DeviceBreakdown {
  device: string
  sessions: number
}

export interface TrafficMetrics {
  sessions_total: number
  users_total: number
  new_users_total: number
  returning_users_total: number
  bounce_rate: number
  engagement_rate: number
  avg_session_duration_seconds: number
  daily: TrafficDailyPoint[]
  top_traffic_sources: TrafficSource[]
  country_breakdown?: CountryBreakdown[]
  device_breakdown?: DeviceBreakdown[]
}

export interface TopSellingProduct {
  name: string
  units_sold: number
  revenue: number
}

export interface SalesMetrics {
  add_to_cart_count: number
  checkout_starts: number
  purchases: number
  revenue: number
  conversion_rate: number
  average_order_value: number
  cart_abandonment_rate: number
  top_selling_products: TopSellingProduct[]
}

export interface SeoDailyPoint {
  date: string
  clicks: number
  impressions: number
  ctr: number
  position: number
}

export interface SeoQueryRow {
  query: string
  clicks: number
  impressions: number
  ctr: number
  position: number
}

export interface SeoPageRow {
  page: string
  clicks: number
  impressions: number
  ctr: number
  position: number
}

export interface IndexedPagesEstimate {
  available: boolean
  indexed: number
  submitted: number
}

export interface CoreWebVitalsBucket {
  good: number
  needs_improvement: number
  poor: number
}

export interface CoreWebVitals {
  available: boolean
  reason?: string
  is_all_devices?: boolean
  largest_contentful_paint?: CoreWebVitalsBucket | null
  interaction_to_next_paint?: CoreWebVitalsBucket | null
  cumulative_layout_shift?: CoreWebVitalsBucket | null
}

export interface KeywordPositionHistory {
  query: string
  daily: { date: string; position: number; clicks: number }[]
}

export interface SeoMetrics {
  clicks_total: number
  impressions_total: number
  ctr_total: number
  avg_position: number
  daily: SeoDailyPoint[]
  top_queries: SeoQueryRow[]
  top_pages: SeoPageRow[]
  keyword_position_history: KeywordPositionHistory[]
  indexed_pages_estimate: IndexedPagesEstimate
  core_web_vitals: CoreWebVitals
}

export interface PagespeedSeoIssue {
  title: string
  description: string
}

export interface PagespeedOpportunity {
  id: string
  title: string
  description: string
  display_value: string
  savings_ms: number | null
}

export type PagespeedCategory = 'performance' | 'accessibility' | 'best_practices' | 'seo'

export interface PagespeedResult {
  available: boolean
  reason?: string
  strategy?: string
  scores?: Record<PagespeedCategory, number | null>
  failing_issues?: Record<PagespeedCategory, PagespeedSeoIssue[]>
  lab_metrics?: Record<string, string>
  opportunities?: PagespeedOpportunity[]
}

export interface PagespeedSeo {
  mobile: PagespeedResult
  desktop: PagespeedResult
}

export interface RealtimeActivePage {
  page: string
  active_users: number
}

export interface RealtimeEvent {
  event: string
  count: number
}

export interface RealtimeDevice {
  device: string
  active_users: number
}

export interface RealtimeActiveUsersPerMinute {
  minutes_ago: number
  active_users: number
}

export type HomeSnapshotMetricKey = 'active_users' | 'views' | 'key_events' | 'event_count'

export interface HomeSnapshotMetric {
  value: number
  change_pct: number | null
}

export interface HomeSnapshotDailyPoint {
  day: number
  date: string
  active_users: number
  views: number
  key_events: number
  event_count: number
}

export interface HomeSnapshot {
  metrics: Record<HomeSnapshotMetricKey, HomeSnapshotMetric>
  daily: HomeSnapshotDailyPoint[]
  daily_previous: HomeSnapshotDailyPoint[]
}

export interface RealtimeMetrics {
  active_users: number
  active_users_per_minute: RealtimeActiveUsersPerMinute[]
  top_active_pages: RealtimeActivePage[]
  recent_events: RealtimeEvent[]
  device_breakdown: RealtimeDevice[]
}

export interface AiCitationPromptResult {
  key: string
  prompt: string
  cited: boolean
  response_excerpt: string
}

export interface AiCitationCheck {
  checked_at: string
  cited_count: number
  total_prompts: number
  citation_rate: number
  results: AiCitationPromptResult[]
}

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({

    getGoogleStatus: build.query<GoogleStatus, void>({
      query: () => '/api/analytics/google/status/',
      transformResponse: (res: { data: GoogleStatus }) => res.data,
      providesTags: ['GoogleAnalytics'],
    }),

    getGoogleConnectUrl: build.query<{ auth_url: string }, void>({
      query: () => '/api/analytics/google/connect-url/',
      transformResponse: (res: { data: { auth_url: string } }) => res.data,
    }),

    getGoogleProperties: build.query<GoogleProperties, void>({
      query: () => '/api/analytics/google/properties/',
      transformResponse: (res: { data: GoogleProperties }) => res.data,
    }),

    selectGoogleProperty: build.mutation<GoogleStatus, { ga4_property_id: string; ga4_property_name: string; gsc_site_url: string }>({
      query: (body) => ({ url: '/api/analytics/google/select/', method: 'POST', body }),
      transformResponse: (res: { data: GoogleStatus }) => res.data,
      invalidatesTags: ['GoogleAnalytics'],
    }),

    disconnectGoogle: build.mutation<void, void>({
      query: () => ({ url: '/api/analytics/google/disconnect/', method: 'POST' }),
      invalidatesTags: ['GoogleAnalytics'],
    }),

    getTrafficMetrics: build.query<TrafficMetrics, DateRangeParams>({
      query: ({ from, to }) => `/api/analytics/traffic/?from=${from}&to=${to}`,
      transformResponse: (res: { data: TrafficMetrics }) => res.data,
      providesTags: ['GoogleAnalytics'],
    }),

    getHomeSnapshot: build.query<HomeSnapshot, DateRangeParams>({
      query: ({ from, to }) => `/api/analytics/home-snapshot/?from=${from}&to=${to}`,
      transformResponse: (res: { data: HomeSnapshot }) => res.data,
      providesTags: ['GoogleAnalytics'],
    }),

    getRealtimeMetrics: build.query<RealtimeMetrics, void>({
      query: () => '/api/analytics/realtime/',
      transformResponse: (res: { data: RealtimeMetrics }) => res.data,
    }),

    getAiCitationCheck: build.query<AiCitationCheck, void>({
      query: () => '/api/analytics/ai-citation/',
      transformResponse: (res: { data: AiCitationCheck }) => res.data,
      providesTags: ['AiCitation'],
    }),

    refreshAiCitationCheck: build.mutation<AiCitationCheck, void>({
      query: () => '/api/analytics/ai-citation/?force=true',
      transformResponse: (res: { data: AiCitationCheck }) => res.data,
      invalidatesTags: ['AiCitation'],
    }),

    getSalesMetrics: build.query<SalesMetrics, DateRangeParams>({
      query: ({ from, to }) => `/api/analytics/sales/?from=${from}&to=${to}`,
      transformResponse: (res: { data: SalesMetrics }) => res.data,
      providesTags: ['GoogleAnalytics'],
    }),

    getSeoMetrics: build.query<SeoMetrics, DateRangeParams>({
      query: ({ from, to }) => `/api/analytics/seo/?from=${from}&to=${to}`,
      transformResponse: (res: { data: SeoMetrics }) => res.data,
      providesTags: ['GoogleAnalytics'],
    }),

    getPagespeedSeo: build.query<PagespeedResult, { strategy: 'MOBILE' | 'DESKTOP' }>({
      query: ({ strategy }) => `/api/analytics/seo/pagespeed/?strategy=${strategy}`,
      transformResponse: (res: { data: PagespeedResult }) => res.data,
      providesTags: ['GooglePagespeed'],
    }),

    refreshPagespeedSeo: build.mutation<PagespeedSeo, void>({
      query: () => ({ url: '/api/analytics/seo/pagespeed/refresh/', method: 'POST' }),
      transformResponse: (res: { data: PagespeedSeo }) => res.data,
      invalidatesTags: ['GooglePagespeed'],
    }),

  }),
  overrideExisting: false,
})

export const {
  useGetGoogleStatusQuery,
  useLazyGetGoogleConnectUrlQuery,
  useGetGooglePropertiesQuery,
  useSelectGooglePropertyMutation,
  useDisconnectGoogleMutation,
  useGetTrafficMetricsQuery,
  useGetHomeSnapshotQuery,
  useGetRealtimeMetricsQuery,
  useGetAiCitationCheckQuery,
  useRefreshAiCitationCheckMutation,
  useGetSalesMetricsQuery,
  useGetSeoMetricsQuery,
  useGetPagespeedSeoQuery,
  useRefreshPagespeedSeoMutation,
} = analyticsApi
