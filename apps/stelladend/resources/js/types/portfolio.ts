export type PortfolioMode = 'simple' | 'advanced';

export type Portfolio = {
    uid: string;
    name: string;
    mode: PortfolioMode;
    isDefault: boolean;
    isPublic: boolean;
};

export type PortfolioSecurity = {
    uid: string;
    ticker: string;
    name: string;
    logoUrl: string | null;
    color?: string;
    dividendPayoutFrequency?: number;
};

export type PortfolioMetricSecondaryCurrency = {
    currentCashAvailable: number;
    currentCashAvailableFormatted: string;
    currentMarketValue: number;
    currentMarketValueFormatted: string;
    currentTotalValue: number;
    currentTotalValueFormatted: string;
    currentGainLossInDollar: number;
    currentGainLossInDollarFormatted: string;
    currentMonthlyIncome: number;
    currentMonthlyIncomeFormatted: string;
    currentAnnualIncome: number;
    currentAnnualIncomeFormatted: string;
};

export type PortfolioMetric = {
    currentCashAvailable: number;
    currentCashAvailableFormatted: string;
    currentMarketValue: number;
    currentMarketValueFormatted: string;
    currentTotalValue: number;
    currentTotalValueFormatted: string;
    currentGainLossInDollar: number;
    currentGainLossInDollarFormatted: string;
    currentGainLossInPercentage: number;
    currentGainLossInPercentageFormatted: string;
    currentHoldingsCount: number;
    currentHoldingsCountFormatted: string;
    currentDividendYield: number;
    currentDividendYieldFormatted: string;
    currentMonthlyIncome: number;
    currentMonthlyIncomeFormatted: string;
    currentAnnualIncome: number;
    currentAnnualIncomeFormatted: string;
    secondaryCurrency?: PortfolioMetricSecondaryCurrency;
};

export type PortfolioHoldingSecondaryCurrency = {
    currentAveragePrice: number;
    currentAveragePriceFormatted: string;
    currentCostBasis: number;
    currentCostBasisFormatted: string;
    currentMarketValue: number;
    currentMarketValueFormatted: string;
    currentMonthlyIncome: number;
    currentMonthlyIncomeFormatted: string;
    currentAnnualIncome: number;
    currentAnnualIncomeFormatted: string;
};

export type PortfolioHolding = {
    uid: string;
    currentSharesOwned: number;
    currentSharesOwnedFormatted: string;
    currentAveragePrice: number;
    currentAveragePriceFormatted: string;
    currentCostBasis: number;
    currentCostBasisFormatted: string;
    currentMarketValue: number;
    currentMarketValueFormatted: string;
    currentDividendYield: number;
    currentDividendYieldFormatted: string;
    currentMonthlyIncome: number;
    currentMonthlyIncomeFormatted: string;
    currentAnnualIncome: number;
    currentAnnualIncomeFormatted: string;
    currentYieldOnCost: number;
    currentYieldOnCostFormatted: string;
    percentageOfPortfolio: number;
    percentageOfPortfolioFormatted: string;
    security: PortfolioSecurity;
    secondaryCurrency?: PortfolioHoldingSecondaryCurrency;
};

export type PortfolioHoldingTotalsSecondaryCurrency = {
    totalCurrentMarketValue: number;
    totalCurrentMarketValueFormatted: string;
    totalCurrentMonthlyIncome: number;
    totalCurrentMonthlyIncomeFormatted: string;
    totalCurrentAnnualIncome: number;
    totalCurrentAnnualIncomeFormatted: string;
};

export type PortfolioHoldingTotals = {
    totalHoldingsCount: number;
    totalHoldingsCountFormatted: string;
    totalCurrentMarketValue: number;
    totalCurrentMarketValueFormatted: string;
    totalCurrentDividendYield: number;
    totalCurrentDividendYieldFormatted: string;
    averageCurrentYieldOnCost: number;
    averageCurrentYieldOnCostFormatted: string;
    totalCurrentMonthlyIncome: number;
    totalCurrentMonthlyIncomeFormatted: string;
    totalCurrentAnnualIncome: number;
    totalCurrentAnnualIncomeFormatted: string;
    secondaryCurrency?: PortfolioHoldingTotalsSecondaryCurrency;
};

export type PortfolioHoldings = {
    items: PortfolioHolding[];
    totals: PortfolioHoldingTotals;
};

export type ManagePortfolioHolding = {
    uid?: string;
    currentSharesOwned: number;
    currentAveragePrice: number;
    currentMarketValueFormatted?: string;
    currentAnnualIncomeFormatted?: string;
    security: PortfolioSecurity;
};

export type PortfolioAllocationSecondaryCurrency = {
    value: number;
    valueFormatted: string;
    income: number;
    incomeFormatted: string;
};

export type PortfolioAllocation = {
    value: number;
    valueFormatted: string;
    valuePercentage: number;
    valuePercentageFormatted: string;
    income: number;
    incomeFormatted: string;
    incomePercentage: number;
    incomePercentageFormatted: string;
    security: PortfolioSecurity;
    secondaryCurrency?: PortfolioAllocationSecondaryCurrency;
};

export type PortfolioAllocationTotalsSecondaryCurrency = {
    totalValue: number;
    totalValueFormatted: string;
    totalIncome: number;
    totalIncomeFormatted: string;
};

export type PortfolioAllocationTotals = {
    totalHoldingsCount: number;
    totalHoldingsCountFormatted: string;
    totalValue: number;
    totalValueFormatted: string;
    totalIncome: number;
    totalIncomeFormatted: string;
    secondaryCurrency?: PortfolioAllocationTotalsSecondaryCurrency;
};

export type PortfolioAllocations = {
    items: PortfolioAllocation[];
    totals: PortfolioAllocationTotals;
};

export type PortfolioHoldingSortBy =
    | 'percentageOfPortfolio'
    | 'security.ticker'
    | 'currentSharesOwned'
    | 'currentMarketValue'
    | 'currentDividendYield'
    | 'currentMonthlyIncome'
    | 'currentAnnualIncome';

export type PortfolioSortDirection = 'asc' | 'desc';

export type PortfolioParams = {
    sortBy: PortfolioHoldingSortBy;
    sortDirection: PortfolioSortDirection;
};

export type PortfolioPageProps = {
    portfolios: Portfolio[];
    selectedPortfolio: Portfolio;
    metrics: PortfolioMetric;
    holdings: PortfolioHoldings;
    allocations: PortfolioAllocations;
    params: PortfolioParams;
};

export type PortfolioHoldingsProps = {
    portfolio: Portfolio;
    holdings: PortfolioHoldings;
    params: PortfolioParams;
};

export type PortfolioAllocationsProps = {
    allocations: PortfolioAllocations;
};
