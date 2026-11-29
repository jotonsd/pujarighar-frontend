import { baseApi } from '@/api/baseApi'
import { Account, JournalEntry, ApiMeta } from '@/lib/types'

interface JournalListResponse { data: JournalEntry[]; pagination: ApiMeta & { total_debit?: string; total_credit?: string } }

export interface ManualJournalLine {
  account_code: string
  debit: string
  credit: string
  memo_bn?: string
  memo_en?: string
}

export interface CreateManualJournalPayload {
  description_bn: string
  description_en?: string
  reference_type: 'EXPENSE' | 'EQUITY' | 'ADJUSTMENT' | 'PURCHASE'
  lines: ManualJournalLine[]
}

interface LedgerLine {
  date: string; entry_number: string; description: string
  debit: string; credit: string; balance: string
}
interface LedgerData {
  account: Account
  opening_balance: string
  closing_balance: string
  lines: LedgerLine[]
}
interface TrialBalanceRow {
  account: { code: string; name_bn: string; name_en: string }
  debit: string
  credit: string
}
export interface ProfitLossData {
  revenue: string
  expense: string
  net_profit: string
  equity_shares: { partner_id: string; name_bn: string; name_en: string; percentage: string; share_amount: string }[]
}

export const accountingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({

    getAccounts: build.query<Account[], { includeInactive?: boolean } | void>({
      query: (args) => `/api/accounting/accounts/${args?.includeInactive ? '?include_inactive=true' : ''}`,
      transformResponse: (res: { data: Account[] }) => res.data,
      providesTags: ['Accounts'],
    }),

    createAccount: build.mutation<Account, { code: string; name_bn: string; name_en: string; account_type: Account['account_type']; parent?: string | null }>({
      query: (body) => ({ url: '/api/accounting/accounts/create/', method: 'POST', body }),
      transformResponse: (res: { data: Account }) => res.data,
      invalidatesTags: ['Accounts'],
    }),

    updateAccount: build.mutation<Account, { id: string } & Partial<Pick<Account, 'name_bn' | 'name_en' | 'account_type' | 'parent' | 'is_active'>>>({
      query: ({ id, ...body }) => ({ url: `/api/accounting/accounts/${id}/update/`, method: 'PATCH', body }),
      transformResponse: (res: { data: Account }) => res.data,
      invalidatesTags: ['Accounts'],
    }),

    getJournalEntries: build.query<JournalListResponse, { page?: number; from?: string; to?: string }>({
      query: ({ page = 1, from = '', to = '' } = {}) => {
        const p = new URLSearchParams({ page: String(page) })
        if (from) p.set('from', from)
        if (to)   p.set('to', to)
        return `/api/accounting/journal-entries/?${p}`
      },
      providesTags: ['JournalEntries'],
    }),

    getLedger: build.query<LedgerData, { accountId: string; from?: string; to?: string }>({
      query: ({ accountId, from = '', to = '' }) => {
        const p = new URLSearchParams()
        if (from) p.set('from', from)
        if (to)   p.set('to', to)
        return `/api/accounting/ledger/${accountId}/?${p}`
      },
      transformResponse: (res: { data: LedgerData }) => res.data,
      providesTags: ['Ledger'],
    }),

    getTrialBalance: build.query<{ rows: TrialBalanceRow[] }, { asOf?: string }>({
      query: ({ asOf = '' } = {}) =>
        `/api/accounting/reports/trial-balance/${asOf ? `?as_of=${asOf}` : ''}`,
      transformResponse: (res: { data: { rows: TrialBalanceRow[] } }) => res.data,
    }),

    getProfitLoss: build.query<ProfitLossData, { from?: string; to?: string }>({
      query: ({ from = '', to = '' } = {}) => {
        const p = new URLSearchParams()
        if (from) p.set('from', from)
        if (to)   p.set('to', to)
        return `/api/accounting/reports/profit-loss/?${p}`
      },
      transformResponse: (res: { data: ProfitLossData }) => res.data,
    }),

    getSalesSummary: build.query<{
      rows: { period: string; total_revenue: string; order_count: number }[];
      total_revenue: string;
      total_orders: number;
      avg_order: string;
    }, { from?: string; to?: string; group_by?: string }>({
      query: ({ from = '', to = '', group_by = 'day' } = {}) => {
        const p = new URLSearchParams()
        if (from)     p.set('from', from)
        if (to)       p.set('to', to)
        if (group_by) p.set('group_by', group_by)
        return `/api/accounting/reports/sales-summary/?${p}`
      },
      transformResponse: (res: { data: { rows: { period: string; total_revenue: string; order_count: number }[]; total_revenue: string; total_orders: number; avg_order: string } }) => res.data,
    }),

    createManualJournal: build.mutation<JournalEntry, CreateManualJournalPayload>({
      query: (body) => ({
        url: '/api/accounting/journal-entries/create/',
        method: 'POST',
        body,
      }),
      transformResponse: (res: { data: JournalEntry }) => res.data,
      invalidatesTags: ['JournalEntries'],
    }),

  }),
  overrideExisting: false,
})

export const {
  useGetAccountsQuery,
  useCreateAccountMutation,
  useUpdateAccountMutation,
  useGetJournalEntriesQuery,
  useGetLedgerQuery,
  useGetTrialBalanceQuery,
  useGetProfitLossQuery,
  useGetSalesSummaryQuery,
  useCreateManualJournalMutation,
} = accountingApi
