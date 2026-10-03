export type SecuritySearchResult = {
  uid: string;
  ticker: string;
  name: string;
  color?: string;
  logoUrl: string | null;
  latestMarketQuote: {
    currentPrice?: number;
    currentPriceFormatted?: string;
  };
};
