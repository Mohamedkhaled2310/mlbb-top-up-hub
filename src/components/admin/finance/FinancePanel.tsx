import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Landmark, LayoutDashboard, Receipt, Wallet } from "lucide-react";
import { getFreshAuthToken } from "../../../lib/store/useStore";
import { adminListFinanceAccountsApi } from "../../../lib/api-client";
import { FinanceOverview } from "./FinanceOverview";
import { ExpensesTab } from "./ExpensesTab";
import { TransfersTab } from "./TransfersTab";
import { AccountsTab } from "./AccountsTab";
import { cairoToday, type DateRange, type FinanceAccount } from "./shared";

type Tab = "overview" | "expenses" | "transfers" | "accounts";
type Preset = "today" | "7d" | "month" | "last_month" | "year" | "custom";

function shiftDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function presetRange(preset: Exclude<Preset, "custom">): DateRange {
  const today = cairoToday();
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "7d":
      return { from: shiftDays(today, -6), to: today };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
    case "last_month": {
      const firstThis = `${today.slice(0, 8)}01`;
      const lastPrev = shiftDays(firstThis, -1);
      return { from: `${lastPrev.slice(0, 8)}01`, to: lastPrev };
    }
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

const PRESETS: { value: Preset; label: string }[] = [
  { value: "today", label: "النهارده" },
  { value: "7d", label: "آخر 7 أيام" },
  { value: "month", label: "الشهر ده" },
  { value: "last_month", label: "الشهر اللي فات" },
  { value: "year", label: "السنة دي" },
  { value: "custom", label: "فترة مخصصة" },
];

const TABS: { value: Tab; label: string; icon: typeof Wallet }[] = [
  { value: "overview", label: "نظرة عامة", icon: LayoutDashboard },
  { value: "expenses", label: "المصاريف", icon: Receipt },
  { value: "transfers", label: "التحويلات", icon: ArrowLeftRight },
  { value: "accounts", label: "الحسابات والخزنة", icon: Landmark },
];

export function FinancePanel() {
  const [tab, setTab] = useState<Tab>("overview");
  const [preset, setPreset] = useState<Preset>("month");
  const [custom, setCustom] = useState<DateRange>(() => presetRange("month"));
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [version, setVersion] = useState(0);

  const range = useMemo(
    () => (preset === "custom" ? custom : presetRange(preset)),
    [preset, custom],
  );

  const loadAccounts = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminListFinanceAccountsApi(token);
    if (Array.isArray(res?.accounts)) setAccounts(res.accounts);
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts, version]);

  // Any change in one tab (expense, transfer, account) refreshes balances and the overview.
  const onChanged = useCallback(() => setVersion((v) => v + 1), []);

  return (
    <div className="rounded-2xl border border-slate-800 bg-card p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold flex items-center gap-2 text-base sm:text-lg text-foreground">
            <Wallet className="w-5 h-5 text-emerald-400" /> الحسابات والأرباح (USD)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            مبيعات التجار، شحن المحافظ، ستار لايت، المصاريف والخزنة في مكان واحد وبالدولار بس
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as Preset)}
            className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-foreground"
          >
            {PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          {preset === "custom" && (
            <>
              <input
                type="date"
                value={custom.from}
                max={custom.to}
                onChange={(e) =>
                  e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))
                }
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-foreground [color-scheme:dark]"
              />
              <span className="text-slate-500 text-xs">إلى</span>
              <input
                type="date"
                value={custom.to}
                min={custom.from}
                max={cairoToday()}
                onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))}
                className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-foreground [color-scheme:dark]"
              />
            </>
          )}
          <span className="text-[11px] text-slate-500 font-mono" dir="ltr">
            {range.from} → {range.to}
          </span>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-800">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.value;
          return (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${
                active
                  ? "border-emerald-400 text-foreground"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "overview" && <FinanceOverview range={range} version={version} />}
      {tab === "expenses" && (
        <ExpensesTab range={range} accounts={accounts} onChanged={onChanged} />
      )}
      {tab === "transfers" && (
        <TransfersTab range={range} accounts={accounts} onChanged={onChanged} />
      )}
      {tab === "accounts" && <AccountsTab accounts={accounts} onChanged={onChanged} />}
    </div>
  );
}
