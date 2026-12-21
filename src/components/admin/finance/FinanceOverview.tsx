import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";
import { getFreshAuthToken } from "../../../lib/store/useStore";
import { adminFinanceOverviewApi } from "../../../lib/api-client";
import { fmtUsd, getExpenseCategory, getTransferKind } from "../../../lib/starlight";
import { Button } from "../../ui/button";
import { toast } from "../../../hooks/use-toast";
import type { DateRange } from "./shared";
import { downloadCsv } from "./csv";

// Diverging pair (validated against the #0a0f20 surface): profit vs loss. Sign is also carried by bar position.
const PROFIT_COLOR = "#4a8cf0";
const LOSS_COLOR = "#e5534b";

const GAME_NAMES: Record<string, string> = {
  mlbb: "Mobile Legends",
  pubg: "PUBG Mobile",
  freefire: "Free Fire",
  hok: "Honor of Kings",
};

type Overview = {
  range: { from: string; to: string };
  sales: { orders: number; revenue_usd: number; cost_usd: number; profit_usd: number };
  starlight: {
    orders: number;
    revenue_usd: number;
    cost_usd: number;
    profit_usd: number;
    missing_cost: number;
  };
  expenses: { total_usd: number; by_category: { category: string; amount_usd: number }[] };
  gross_profit_usd: number;
  net_profit_usd: number;
  wallet: {
    topups_usd: number;
    topups_count: number;
    refunds_usd: number;
    adjustments_usd: number;
  };
  cash: { in_usd: number; out_usd: number; net_usd: number; by_kind: Record<string, number> };
  treasury_total_usd: number;
  accounts: { id: string; name: string; balance_usd: number; is_active: boolean }[];
  daily: {
    date: string;
    sales_usd: number;
    sales_profit_usd: number;
    starlight_profit_usd: number;
    expenses_usd: number;
    net_usd: number;
  }[];
  by_game: { game_id: string; orders: number; revenue_usd: number; profit_usd: number }[];
  top_merchants: {
    merchant_id: string;
    email: string | null;
    orders: number;
    revenue_usd: number;
    profit_usd: number;
  }[];
};

function Tile({
  label,
  value,
  sub,
  emphasis,
}: {
  label: string;
  value: string;
  sub?: string;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${emphasis ? "border-emerald-500/40 bg-emerald-950/15" : "border-slate-800 bg-slate-950/40"}`}
    >
      <div className="text-[11px] text-slate-400">{label}</div>
      <div
        className={`font-extrabold text-foreground font-mono mt-1 ${emphasis ? "text-2xl sm:text-3xl" : "text-lg sm:text-xl"}`}
      >
        {value}
      </div>
      {sub && <div className="text-[11px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function DailyNetChart({ daily }: { daily: Overview["daily"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const maxAbs = Math.max(1, ...daily.map((d) => Math.abs(d.net_usd)));
  const hasNeg = daily.some((d) => d.net_usd < 0);
  const hasPos = daily.some((d) => d.net_usd > 0);
  // Baseline position: full height for positive-only, middle when both signs exist.
  const posShare = hasNeg && hasPos ? 0.5 : hasNeg ? 0 : 1;
  const H = 160;
  const hovered = hover !== null ? daily[hover] : null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-bold text-slate-200">صافي الربح اليومي</div>
        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: PROFIT_COLOR }} /> ربح
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: LOSS_COLOR }} /> خسارة
          </span>
        </div>
      </div>
      <div className="relative" style={{ height: H }} onMouseLeave={() => setHover(null)} dir="ltr">
        <div
          className="absolute inset-x-0 border-t border-slate-600"
          style={{ top: H * posShare }}
        />
        <div className="absolute inset-0 flex items-stretch gap-[2px]">
          {daily.map((d, i) => {
            const h =
              (Math.abs(d.net_usd) / maxAbs) * H * (d.net_usd >= 0 ? posShare : 1 - posShare);
            const positive = d.net_usd >= 0;
            return (
              <div
                key={d.date}
                className="relative flex-1 min-w-[3px] cursor-default"
                onMouseEnter={() => setHover(i)}
              >
                {hover === i && <div className="absolute inset-0 bg-slate-700/30 rounded-sm" />}
                {d.net_usd !== 0 && (
                  <div
                    className="absolute inset-x-0"
                    style={{
                      background: positive ? PROFIT_COLOR : LOSS_COLOR,
                      height: Math.max(2, h),
                      top: positive ? H * posShare - Math.max(2, h) : H * posShare,
                      borderRadius: positive ? "4px 4px 0 0" : "0 0 4px 4px",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
        {hovered && (
          <div
            className="absolute z-10 top-0 pointer-events-none rounded-lg border border-slate-700 bg-card px-2.5 py-2 text-[11px] text-slate-200 shadow-xl"
            style={{ [hover! > daily.length / 2 ? "right" : "left"]: 4 }}
            dir="rtl"
          >
            <div className="font-mono text-slate-400 mb-1" dir="ltr">
              {hovered.date}
            </div>
            <div>
              مبيعات التجار: <span className="font-mono">{fmtUsd(hovered.sales_usd)}</span>
            </div>
            <div>
              ربح الشحن: <span className="font-mono">{fmtUsd(hovered.sales_profit_usd)}</span>
            </div>
            <div>
              ربح ستار لايت:{" "}
              <span className="font-mono">{fmtUsd(hovered.starlight_profit_usd)}</span>
            </div>
            <div>
              المصاريف: <span className="font-mono">−{fmtUsd(hovered.expenses_usd)}</span>
            </div>
            <div className="font-bold border-t border-slate-700 mt-1 pt-1">
              الصافي: <span className="font-mono">{fmtUsd(hovered.net_usd)}</span>
            </div>
          </div>
        )}
      </div>
      {daily.length > 0 && (
        <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1" dir="ltr">
          <span>{daily[0]!.date.slice(5)}</span>
          <span>{daily[daily.length - 1]!.date.slice(5)}</span>
        </div>
      )}
    </div>
  );
}

export function FinanceOverview({ range, version }: { range: DateRange; version: number }) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminFinanceOverviewApi(token, range);
      if (res?.error) throw new Error(res.error);
      setData(res);
    } catch (e: any) {
      toast({ title: "تعذر تحميل الحسابات", description: e?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const pnl = useMemo(() => {
    if (!data) return [];
    return [
      {
        label: "مبيعات التجار",
        value: data.sales.revenue_usd,
        sub: `${data.sales.orders} طلب ناجح`,
      },
      { label: "تكلفة الباقات (فازر)", value: -data.sales.cost_usd },
      { label: "ربح الشحن", value: data.sales.profit_usd, strong: true },
      {
        label: "إيراد ستار لايت",
        value: data.starlight.revenue_usd,
        sub: `${data.starlight.orders} طلب مدفوع`,
      },
      { label: "تكلفة ستار لايت", value: -data.starlight.cost_usd },
      { label: "ربح ستار لايت", value: data.starlight.profit_usd, strong: true },
      { label: "إجمالي الربح", value: data.gross_profit_usd, strong: true },
      { label: "المصاريف التشغيلية", value: -data.expenses.total_usd },
      { label: "صافي الربح", value: data.net_profit_usd, strong: true, final: true },
    ];
  }, [data]);

  const exportReport = () => {
    if (!data) return;
    const rows: unknown[][] = [
      ["الفترة", `${data.range.from} → ${data.range.to}`],
      [],
      ...pnl.map((r) => [r.label, r.value.toFixed(2)]),
      [],
      ["شحن محافظ التجار", data.wallet.topups_usd.toFixed(2)],
      ["استرداد للتجار", data.wallet.refunds_usd.toFixed(2)],
      ["إجمالي الخزنة", data.treasury_total_usd.toFixed(2)],
      [],
      ["اليوم", "مبيعات", "ربح الشحن", "ربح ستار لايت", "مصاريف", "الصافي"],
      ...data.daily.map((d) => [
        d.date,
        d.sales_usd,
        d.sales_profit_usd,
        d.starlight_profit_usd,
        d.expenses_usd,
        d.net_usd,
      ]),
    ];
    downloadCsv(
      `finance-report-${data.range.from}_${data.range.to}.csv`,
      ["البند", "القيمة (USD)"],
      rows,
    );
  };

  if (!data) {
    return (
      <div className="py-10 text-center text-xs text-slate-500">
        {loading ? "جاري حساب الأرقام..." : "لا توجد بيانات"}
      </div>
    );
  }

  const margin =
    data.sales.revenue_usd > 0 ? (data.sales.profit_usd / data.sales.revenue_usd) * 100 : 0;
  const maxGameProfit = Math.max(1, ...data.by_game.map((g) => Math.abs(g.profit_usd)));

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        <Button
          size="sm"
          variant="outline"
          className="border-slate-700 bg-slate-900 text-slate-200"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> تحديث
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="border-slate-700 bg-slate-900 text-slate-200"
          onClick={exportReport}
        >
          <Download className="w-3.5 h-3.5" /> تقرير CSV
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="col-span-2 lg:col-span-1">
          <Tile
            label="صافي الربح"
            value={fmtUsd(data.net_profit_usd)}
            sub="بعد التكلفة والمصاريف"
            emphasis
          />
        </div>
        <Tile
          label="مبيعات التجار"
          value={fmtUsd(data.sales.revenue_usd)}
          sub={`${data.sales.orders} طلب • هامش ${margin.toFixed(1)}%`}
        />
        <Tile
          label="شحن محافظ التجار"
          value={fmtUsd(data.wallet.topups_usd)}
          sub={`${data.wallet.topups_count} عملية شحن`}
        />
        <Tile
          label="إجمالي الخزنة الآن"
          value={fmtUsd(data.treasury_total_usd)}
          sub={`${data.accounts.filter((a) => a.is_active).length} حساب`}
        />
      </div>

      {data.starlight.missing_cost > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {data.starlight.missing_cost} طلب ستار لايت مدفوع من غير تكلفة، فربحه محسوب كأن تكلفته
          صفر. ضيف التكلفة من جدول طلبات ستار لايت.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,22rem)_1fr] gap-3">
        {/* P&L statement */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-xs font-bold text-slate-200 mb-2">قائمة الأرباح والخسائر</div>
          <table className="w-full text-xs">
            <tbody>
              {pnl.map((r) => (
                <tr
                  key={r.label}
                  className={
                    r.final
                      ? "border-t-2 border-slate-600"
                      : r.strong
                        ? "border-t border-slate-800"
                        : ""
                  }
                >
                  <td className={`py-1.5 ${r.strong ? "font-bold text-foreground" : "text-slate-400"}`}>
                    {r.label}
                    {r.sub && <span className="text-[10px] text-slate-500 mr-1">({r.sub})</span>}
                  </td>
                  <td
                    className={`py-1.5 text-left font-mono ${r.strong ? "font-bold text-foreground" : "text-slate-300"} ${r.final ? "text-base" : ""}`}
                  >
                    {fmtUsd(r.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DailyNetChart daily={data.daily} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Profit by game: one series, single hue, sorted */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-1.5">
          <div className="text-xs font-bold text-slate-200">الربح حسب اللعبة</div>
          {data.by_game.length === 0 && (
            <div className="text-[11px] text-slate-500 py-2">لا توجد مبيعات</div>
          )}
          {data.by_game.map((g) => (
            <div
              key={g.game_id}
              className="text-[11px] rounded-md px-1 py-0.5 hover:bg-slate-800/40"
              title={`${GAME_NAMES[g.game_id] || g.game_id}: ${g.orders} طلب • مبيعات ${fmtUsd(g.revenue_usd)} • ربح ${fmtUsd(g.profit_usd)}`}
            >
              <div className="flex justify-between text-slate-300">
                <span>{GAME_NAMES[g.game_id] || g.game_id}</span>
                <span className="font-mono text-slate-200">{fmtUsd(g.profit_usd)}</span>
              </div>
              <div className="h-2 mt-1 rounded-full bg-slate-800/60 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, (Math.abs(g.profit_usd) / maxGameProfit) * 100)}%`,
                    background: PROFIT_COLOR,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Top merchants */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
          <div className="text-xs font-bold text-slate-200 mb-2">أكتر التجار شراءً</div>
          {data.top_merchants.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-2">لا توجد مبيعات</div>
          ) : (
            <table className="w-full text-[11px]">
              <thead className="text-slate-500">
                <tr>
                  <th className="text-right font-normal pb-1">التاجر</th>
                  <th className="text-left font-normal pb-1">مبيعات</th>
                  <th className="text-left font-normal pb-1">ربح</th>
                </tr>
              </thead>
              <tbody>
                {data.top_merchants.map((m) => (
                  <tr key={m.merchant_id} className="border-t border-slate-800/60">
                    <td
                      className="py-1 text-slate-300 truncate max-w-[9rem]"
                      dir="ltr"
                      title={m.email || m.merchant_id}
                    >
                      {m.email || m.merchant_id.slice(0, 8)}
                      <span className="text-slate-500"> ({m.orders})</span>
                    </td>
                    <td className="py-1 text-left font-mono text-slate-200">
                      {fmtUsd(m.revenue_usd)}
                    </td>
                    <td className="py-1 text-left font-mono text-slate-200">
                      {fmtUsd(m.profit_usd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Cash flow & wallets */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 space-y-2 text-[11px]">
          <div className="text-xs font-bold text-slate-200">حركة الفلوس في الفترة</div>
          <div className="flex justify-between text-slate-300">
            <span>وارد على الخزنة</span>
            <span className="font-mono text-slate-100">+{fmtUsd(data.cash.in_usd)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>صادر (تحويلات + مصاريف)</span>
            <span className="font-mono text-slate-100">−{fmtUsd(data.cash.out_usd)}</span>
          </div>
          {Object.entries(data.cash.by_kind).map(([kind, amount]) => (
            <div key={kind} className="flex justify-between text-slate-500 pr-3">
              <span>{getTransferKind(kind).label}</span>
              <span className="font-mono">{fmtUsd(amount)}</span>
            </div>
          ))}
          <div className="flex justify-between font-bold text-foreground border-t border-slate-800 pt-1.5">
            <span>صافي الحركة</span>
            <span className="font-mono">{fmtUsd(data.cash.net_usd)}</span>
          </div>
          <div className="border-t border-slate-800 pt-1.5 space-y-1 text-slate-400">
            <div className="flex justify-between">
              <span>استرداد للتجار (فشل شحن)</span>
              <span className="font-mono">{fmtUsd(data.wallet.refunds_usd)}</span>
            </div>
            <div className="flex justify-between">
              <span>تعديلات يدوية على المحافظ</span>
              <span className="font-mono">{fmtUsd(data.wallet.adjustments_usd)}</span>
            </div>
          </div>
          {data.expenses.by_category.length > 0 && (
            <div className="border-t border-slate-800 pt-1.5 space-y-1">
              {data.expenses.by_category.map((c) => (
                <div key={c.category} className="flex justify-between text-slate-400">
                  <span>{getExpenseCategory(c.category).label}</span>
                  <span className="font-mono">{fmtUsd(c.amount_usd)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
