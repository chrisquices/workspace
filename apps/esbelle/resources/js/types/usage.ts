export type UserUsageSortColumn = "date" | "userName" | "creditSpend" | "providerCost" | "profit";

export interface UsageUserOption {
    id: number
    name: string
}

export interface UserUsage {
    date: string
    dateLabel: string
    userId: number
    userName: string
    creditSpendLabel: string
    providerCostLabel: string
    profitLabel: string
}
