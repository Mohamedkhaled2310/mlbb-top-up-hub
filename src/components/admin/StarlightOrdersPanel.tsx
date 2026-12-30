import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Gift,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { getFreshAuthToken } from "../../lib/store/useStore";
import {
  adminCreateStarlightOrderApi,
  adminDeleteStarlightOrderApi,
  adminListStarlightOrdersApi,
  adminUpdateStarlightOrderApi,
} from "../../lib/api-client";
import { AdminPagination, usePagination } from "./AdminPagination";
import {
  STARLIGHT_PACKAGES,
  STARLIGHT_STATUSES,
  fmtUsd,
  getStarlightStatus,
  type StarlightPackageType,
  type StarlightStatus,
} from "../../lib/starlight";
import { CopyButton } from "../CopyButton";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { toast } from "../../hooks/use-toast";

type Order = {
  id: string;
  order_ref: string;
  package_type: StarlightPackageType;
  merchant_id: string | null;
  merchant_email: string | null;
  store_name: string | null;
  player_id: string;
  zone_id: string | null;
  nickname: string | null;
  quantity: number;
  status: StarlightStatus;
  price_usd: number | null;
  cost_usd: number | null;
  merchant_note: string | null;
  admin_note: string | null;
  paid_at: string | null;
  delivered_at: string | null;
  created_at: string;
};

type FormState = {
  id: string | null;
  package_type: StarlightPackageType;
  store_name: string;
  player_id: string;
  zone_id: string;
  nickname: string;
  quantity: string;
  price_usd: string;
  cost_usd: string;
  status: StarlightStatus;
  admin_note: string;
  isMerchantOrder: boolean;
};

const emptyForm = (): FormState => ({
  id: null,
  package_type: "starlight_gift",
  store_name: "",
  player_id: "",
  zone_id: "",
  nickname: "",
  quantity: "1",
  price_usd: "",
  cost_usd: "",
  status: "awaiting_payment",
  admin_note: "",
  isMerchantOrder: false,
});

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB") : "—");

export function StarlightOrdersPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [totals, setTotals] = useState({ revenue: 0, profit: 0 });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | StarlightStatus>("all");
  const [packageFilter, setPackageFilter] = useState<"all" | StarlightPackageType>("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    const token = await getFreshAuthToken();
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const res = await adminListStarlightOrdersApi(token);
      if (res?.error) throw new Error(res.error);
      setOrders(Array.isArray(res?.orders) ? res.orders : []);
      setTotals({ revenue: Number(res?.revenue_usd || 0), profit: Number(res?.profit_usd || 0) });
    } catch (e: any) {
      if (!silent)
        toast({
          title: "تعذر تحميل طلبات ستار لايت",
          description: e?.message,
          variant: "destructive",
        });
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const s of STARLIGHT_STATUSES) c[s.value] = 0;
    for (const o of orders) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (statusFilter === "all" || o.status === statusFilter) &&
        (packageFilter === "all" || o.package_type === packageFilter) &&
        (!q ||
          o.player_id.includes(q) ||
          o.order_ref.toLowerCase().includes(q) ||
          (o.store_name || "").toLowerCase().includes(q) ||
          (o.merchant_email || "").toLowerCase().includes(q)),
    );
  }, [orders, statusFilter, packageFilter, search]);

  const pag = usePagination(filtered, 10);

  const changeStatus = async (order: Order, status: StarlightStatus) => {
    if (status === order.status) return;
    const token = await getFreshAuthToken();
    if (!token) return;
    setUpdatingId(order.id);
    try {
      const res = await adminUpdateStarlightOrderApi(token, { id: order.id, status });
      if (!res?.success) throw new Error(res?.error || "فشل التحديث");
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...res.order } : o)));
      toast({
        title: `تم تحديث ${order.order_ref}`,
        description: getStarlightStatus(status).label,
      });
    } catch (e: any) {
      toast({ title: "فشل تحديث الحالة", description: e?.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const save = async () => {
    if (!form) return;
    if (!/^\d{3,32}$/.test(form.player_id.replace(/\s+/g, ""))) {
      toast({ title: "ID اللاعب غير صحيح", variant: "destructive" });
      return;
    }
    if (!form.isMerchantOrder && !form.store_name.trim()) {
      toast({ title: "اكتب اسم المتجر / العميل", variant: "destructive" });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        package_type: form.package_type,
        player_id: form.player_id.replace(/\s+/g, ""),
        zone_id: form.zone_id.replace(/\s+/g, ""),
        nickname: form.nickname.trim(),
        quantity: Number(form.quantity) || 1,
        price_usd: form.price_usd === "" ? null : Number(form.price_usd),
        cost_usd: form.cost_usd === "" ? null : Number(form.cost_usd),
        status: form.status,
        admin_note: form.admin_note,
      };
      if (!form.isMerchantOrder) payload["store_name"] = form.store_name.trim();
      const res = form.id
        ? await adminUpdateStarlightOrderApi(token, { id: form.id, ...payload })
        : await adminCreateStarlightOrderApi(token, payload);
      if (!res?.success) throw new Error(res?.error || "فشل الحفظ");
      toast({ title: form.id ? "تم تعديل الطلب" : "تمت إضافة الطلب ✅" });
      setForm(null);
      await load(true);
    } catch (e: any) {
      toast({ title: "فشل الحفظ", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (order: Order) => {
    if (!window.confirm(`حذف الطلب ${order.order_ref} نهائياً؟`)) return;
    const token = await getFreshAuthToken();
    if (!token) return;
    const res = await adminDeleteStarlightOrderApi(token, order.id);
    if (!res?.success) {
      toast({ title: "فشل الحذف", description: res?.error, variant: "destructive" });
      return;
    }
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
  };

  const exportCsv = () => {
    const header = [
      "No.",
      "Order Ref",
      "Package",
      "Order Date",
      "Delivery Date",
      "Status",
      "Player ID",
      "Zone",
      "Store / Merchant",
      "Qty",
      "Nickname",
      "Price USD",
      "Cost USD",
      "Notes",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filtered.map((o, i) =>
      [
        filtered.length - i,
        o.order_ref,
        STARLIGHT_PACKAGES[o.package_type]?.name,
        fmtDate(o.created_at),
        o.delivered_at ? fmtDate(o.delivered_at) : "",
        getStarlightStatus(o.status).label,
        o.player_id,
        o.zone_id,
        o.store_name || o.merchant_email,
        o.quantity,
        o.nickname,
        o.price_usd ?? "",
        o.cost_usd ?? "",
        [o.merchant_note, o.admin_note].filter(Boolean).join(" | "),
      ]
        .map(esc)
        .join(","),
    );
    const blob = new Blob(["﻿" + [header.map(esc).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `starlight-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-card p-3.5 sm:p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-extrabold flex items-center gap-2 text-base sm:text-lg text-foreground">
            <Gift className="w-5 h-5 text-amber-400" /> طلبات ستار لايت (Order Tracker)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            طلبات Star Light Gift و Premium Gift اللي التجار بيحجزوها عبر واتساب، وتقدر تضيف طلبات
            يدوي من برّه الموقع
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs bg-slate-800/80 border border-slate-700 px-2.5 py-1 rounded-lg text-slate-300">
            إيراد مدفوع: <strong className="text-foreground font-mono">{fmtUsd(totals.revenue)}</strong>{" "}
            • ربح: <strong className="text-foreground font-mono">{fmtUsd(totals.profit)}</strong>
          </span>
          <Button
            size="sm"
            variant="outline"
            className="border-slate-700 bg-slate-900 text-slate-200"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            size="sm"
            className="bg-amber-600 hover:bg-amber-500 text-white font-bold shadow-sm"
            onClick={() => setForm(emptyForm())}
          >
            <Plus className="w-4 h-4" /> طلب يدوي
          </Button>
        </div>
      </div>

      {/* Status filter chips with counts */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setStatusFilter("all")}
          className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-colors ${statusFilter === "all" ? "bg-primary text-primary-foreground border-primary" : "border-border bg-muted/50 text-foreground hover:border-primary/50"}`}
        >
          الكل ({counts["all"]})
        </button>
        {STARLIGHT_STATUSES.map((s) => (
          <button
            key={s.value}
            onClick={() => setStatusFilter(s.value)}
            className={`px-3 py-1 rounded-full border text-[11px] font-bold transition-all ${s.className} ${statusFilter === s.value ? "ring-2 ring-primary/50 opacity-100" : "opacity-85 hover:opacity-100"}`}
          >
            {s.label} ({counts[s.value] ?? 0})
          </button>
        ))}
      </div>

      {/* Add / edit form */}
      {form && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/10 p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              {form.id ? "تعديل طلب" : "إضافة طلب يدوي"}
            </h3>
            <button onClick={() => setForm(null)} className="text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="col-span-2 lg:col-span-1">
              <label className="text-[11px] text-slate-300">الباقة</label>
              <select
                value={form.package_type}
                onChange={(e) =>
                  setForm({ ...form, package_type: e.target.value as StarlightPackageType })
                }
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {(Object.keys(STARLIGHT_PACKAGES) as StarlightPackageType[]).map((k) => (
                  <option key={k} value={k}>
                    {STARLIGHT_PACKAGES[k].name}
                  </option>
                ))}
              </select>
            </div>
            {!form.isMerchantOrder && (
              <div className="col-span-2 lg:col-span-1">
                <label className="text-[11px] text-slate-300">اسم المتجر / العميل *</label>
                <Input
                  value={form.store_name}
                  onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                  placeholder="East store"
                  maxLength={120}
                  className="mt-1 bg-slate-900 border-slate-700 text-foreground"
                />
              </div>
            )}
            <div>
              <label className="text-[11px] text-slate-300">ID اللاعب *</label>
              <Input
                dir="ltr"
                inputMode="numeric"
                value={form.player_id}
                onChange={(e) => setForm({ ...form, player_id: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">Zone ID</label>
              <Input
                dir="ltr"
                inputMode="numeric"
                value={form.zone_id}
                onChange={(e) => setForm({ ...form, zone_id: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">Nickname</label>
              <Input
                dir="ltr"
                maxLength={64}
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">الكمية</label>
              <Input
                type="number"
                min={1}
                max={100}
                dir="ltr"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">سعر البيع (USD)</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                value={form.price_usd}
                onChange={(e) => setForm({ ...form, price_usd: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">التكلفة عليك (USD)</label>
              <Input
                type="number"
                min={0}
                step="0.01"
                dir="ltr"
                value={form.cost_usd}
                onChange={(e) => setForm({ ...form, cost_usd: e.target.value })}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300">الحالة</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StarlightStatus })}
                className="mt-1 w-full h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-sm text-foreground"
              >
                {STARLIGHT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2 lg:col-span-4">
              <label className="text-[11px] text-slate-300">ملاحظات الإدارة</label>
              <Input
                value={form.admin_note}
                onChange={(e) => setForm({ ...form, admin_note: e.target.value })}
                maxLength={1000}
                className="mt-1 bg-slate-900 border-slate-700 text-foreground"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900 text-slate-200"
              onClick={() => setForm(null)}
            >
              إلغاء
            </Button>
            <Button
              size="sm"
              className="bg-amber-600 hover:bg-amber-500 text-white font-bold"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />} حفظ
            </Button>
          </div>
        </div>
      )}

      {/* Search & filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بـ ID اللاعب، رقم الطلب، المتجر أو إيميل التاجر..."
            className="pr-8 bg-slate-900 border-slate-700 text-foreground text-xs"
          />
        </div>
        <select
          value={packageFilter}
          onChange={(e) => setPackageFilter(e.target.value as typeof packageFilter)}
          className="h-9 rounded-md border border-slate-700 bg-slate-900 px-2 text-xs text-foreground"
        >
          <option value="all">كل الباقات</option>
          {(Object.keys(STARLIGHT_PACKAGES) as StarlightPackageType[]).map((k) => (
            <option key={k} value={k}>
              {STARLIGHT_PACKAGES[k].name}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          className="border-slate-700 bg-slate-900 text-slate-200"
          onClick={exportCsv}
          disabled={filtered.length === 0}
        >
          <Download className="w-3.5 h-3.5" /> CSV
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-xs text-right min-w-[960px]">
          <thead className="bg-slate-900/80 text-slate-400">
            <tr>
              <th className="p-2.5 font-semibold">#</th>
              <th className="p-2.5 font-semibold">الباقة</th>
              <th className="p-2.5 font-semibold">تاريخ الطلب</th>
              <th className="p-2.5 font-semibold">تاريخ التسليم</th>
              <th className="p-2.5 font-semibold">الحالة</th>
              <th className="p-2.5 font-semibold">ID اللاعب</th>
              <th className="p-2.5 font-semibold">المتجر / التاجر</th>
              <th className="p-2.5 font-semibold">الكمية</th>
              <th className="p-2.5 font-semibold">السعر (USD)</th>
              <th className="p-2.5 font-semibold">ملاحظات</th>
              <th className="p-2.5 w-20"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {pag.paginatedItems.map((o, i) => {
              const status = getStarlightStatus(o.status);
              return (
                <tr key={o.id} className="hover:bg-slate-900/50 align-top">
                  <td className="p-2.5 text-slate-500 font-mono">
                    {filtered.length - (pag.startIndex + i)}
                    <div className="text-[10px] text-slate-500" dir="ltr">
                      {o.order_ref}
                    </div>
                  </td>
                  <td className="p-2.5 font-bold whitespace-nowrap" dir="ltr">
                    <span
                      className={
                        o.package_type === "starlight_premium_gift"
                          ? "text-fuchsia-300"
                          : "text-amber-300"
                      }
                    >
                      {STARLIGHT_PACKAGES[o.package_type]?.name ?? o.package_type}
                    </span>
                  </td>
                  <td className="p-2.5 font-mono text-slate-300 whitespace-nowrap">
                    {fmtDate(o.created_at)}
                  </td>
                  <td className="p-2.5 font-mono text-slate-300 whitespace-nowrap">
                    {fmtDate(o.delivered_at)}
                  </td>
                  <td className="p-2.5">
                    <div className="flex items-center gap-1">
                      <select
                        value={o.status}
                        disabled={updatingId === o.id}
                        onChange={(e) => void changeStatus(o, e.target.value as StarlightStatus)}
                        className={`rounded-full border px-2 py-1 text-[11px] font-bold bg-transparent cursor-pointer ${status.className}`}
                      >
                        {STARLIGHT_STATUSES.map((s) => (
                          <option key={s.value} value={s.value} className="bg-slate-900 text-foreground">
                            {s.label}
                          </option>
                        ))}
                      </select>
                      {updatingId === o.id && (
                        <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
                      )}
                    </div>
                  </td>
                  <td className="p-2.5 font-mono text-foreground whitespace-nowrap">
                    <span className="inline-flex items-center gap-1" dir="ltr">
                      {o.player_id}
                      {o.zone_id ? <span className="text-slate-500">({o.zone_id})</span> : null}
                      <CopyButton text={o.player_id} />
                    </span>
                    {o.nickname && (
                      <div className="text-[10px] text-slate-400 font-sans" dir="ltr">
                        {o.nickname}
                      </div>
                    )}
                  </td>
                  <td className="p-2.5 text-slate-300">
                    {o.store_name && <div className="font-semibold">{o.store_name}</div>}
                    {o.merchant_email && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1" dir="ltr">
                        <MessageCircle className="w-3 h-3 text-emerald-400" /> {o.merchant_email}
                      </div>
                    )}
                    {!o.store_name && !o.merchant_email && "—"}
                  </td>
                  <td className="p-2.5 font-mono text-foreground">{o.quantity}</td>
                  <td className="p-2.5 font-mono text-foreground whitespace-nowrap">
                    {o.price_usd != null ? (
                      fmtUsd(Number(o.price_usd))
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                    {o.price_usd != null && o.cost_usd != null && (
                      <div className="text-[10px] text-slate-400">
                        ربح {fmtUsd(Number(o.price_usd) - Number(o.cost_usd))}
                      </div>
                    )}
                    {o.price_usd != null && o.cost_usd == null && o.status !== "cancelled" && (
                      <div className="text-[10px] text-amber-400">التكلفة ناقصة</div>
                    )}
                  </td>
                  <td className="p-2.5 text-[11px] max-w-[200px]">
                    {o.merchant_note && (
                      <div className="text-slate-300">التاجر: {o.merchant_note}</div>
                    )}
                    {o.admin_note && <div className="text-slate-400">الإدارة: {o.admin_note}</div>}
                  </td>
                  <td className="p-2.5">
                    <div className="flex gap-1 justify-end">
                      <button
                        title="تعديل"
                        onClick={() =>
                          setForm({
                            id: o.id,
                            package_type: o.package_type,
                            store_name: o.store_name || "",
                            player_id: o.player_id,
                            zone_id: o.zone_id || "",
                            nickname: o.nickname || "",
                            quantity: String(o.quantity),
                            price_usd: o.price_usd != null ? String(o.price_usd) : "",
                            cost_usd: o.cost_usd != null ? String(o.cost_usd) : "",
                            status: o.status,
                            admin_note: o.admin_note || "",
                            isMerchantOrder: Boolean(o.merchant_id) && !o.store_name,
                          })
                        }
                        className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        title="حذف"
                        onClick={() => void remove(o)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-300 hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={11} className="p-6 text-center text-slate-500">
                  {loading ? "جاري التحميل..." : "لا توجد طلبات مطابقة."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <AdminPagination
        page={pag.page}
        totalPages={pag.totalPages}
        totalItems={pag.totalItems}
        startIndex={pag.startIndex}
        endIndex={pag.endIndex}
        pageSize={pag.pageSize}
        onPageChange={pag.setPage}
        onPageSizeChange={pag.setPageSize}
      />
    </div>
  );
}
