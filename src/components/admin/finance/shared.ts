export type DateRange = { from: string; to: string };

export type FinanceAccount = {
  id: string;
  name: string;
  kind: string;
  opening_balance_usd: number;
  is_active: boolean;
  inflow_usd: number;
  outflow_usd: number;
  balance_usd: number;
};

/** Today's date in Cairo as YYYY-MM-DD. */
export function cairoToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
}
