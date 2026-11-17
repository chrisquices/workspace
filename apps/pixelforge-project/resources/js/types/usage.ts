export type UserUsageSortColumn = "date" | "userName" | "creditSpend" | "providerCost" | "profit";

export interface UsageReconciliationTotals {
    localProviderCost: string
    localProviderCostFormatted: string
    providerReportedCost: string
    providerReportedCostFormatted: string
    difference: string
    differenceFormatted: string
}

export interface UsageUserOption {
    id: number
    name: string
}

export interface UserUsage {
    date: string
    dateFormatted: string
    userId: number
    userName: string
    creditSpend: string
    creditSpendFormatted: string
    providerCost: string
    providerCostFormatted: string
    profit: string
    profitFormatted: string
}
