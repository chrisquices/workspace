export type CalendarPeriod = {
  year: string;
  month: string;
  period: string;
  isCurrentPeriod: boolean;
};

export type CalendarEventSecondaryCurrency = {
  amount: number;
  amountFormatted: string;
  totalExpected: number;
  totalExpectedFormatted: string;
};

export type CalendarEvent = {
  type: 'ex' | 'pay';
  currency: string | null;
  exDividendDate: string;
  daysUntilExDividendDate: number;
  paymentDate: string | null;
  daysUntilPaymentDate: number | null;
  amount: number;
  amountFormatted: string;
  currentSharesOwned: number;
  currentSharesOwnedFormatted: string;
  totalExpected: number;
  totalExpectedFormatted: string;
  secondaryCurrency?: CalendarEventSecondaryCurrency;
  security: {
    uid: string;
    ticker: string;
    name: string;
  };
};

export type CalendarDay = {
  date: string;
  dateFormatted: string;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  totalPayments: number;
  totalPaymentsFormatted: string | null;
  events: CalendarEvent[];
};

export type CalendarSource = {
  uid: string;
  name: string;
  isIncludedInCalendar: boolean;
};

export type CalendarPageProps = {
  periods: CalendarPeriod[];
  selectedPeriod: CalendarPeriod;
  days: CalendarDay[];
  portfolios: CalendarSource[];
};
