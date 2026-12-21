import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Gift,
  Loader2,
  MessageCircle,
  RefreshCw,
  Star,
} from "lucide-react";
import { getFreshAuthToken } from "../lib/store/useStore";
import {
  merchantCreateStarlightOrderApi,
  merchantListStarlightOrdersApi,
  validatePlayerApi,
} from "../lib/api-client";
import {
  STARLIGHT_PACKAGES,
  buildStarlightWhatsAppUrl,
  getStarlightStatus,
  type StarlightPackageType,
} from "../lib/starlight";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { toast } from "../hooks/use-toast";

type StarlightOrder = {
  id: string;
  order_ref: string;
  package_type: StarlightPackageType;
  player_id: string;
  zone_id: string | null;
  nickname: string | null;
  quantity: number;
  status: string;
  price_usd: number | null;
  created_at: string;
};

const CARD_STYLES: Record<
  StarlightPackageType,
  { border: string; bg: string; icon: typeof Star; accent: string }
> = {
  starlight_gift: {
    border: "border-amber-400/40",
    bg: "from-amber-950 to-card",
    icon: Star,
    accent: "text-amber-300",
  },
  starlight_premium_gift: {
    border: "border-fuchsia-400/40",
    bg: "from-fuchsia-950 to-card",
    icon: Crown,
    accent: "text-fuchsia-300",
  },
};

export function StarlightGiftsSection() {
  const [orders, setOrders] = useState<StarlightOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selected, setSelected] = useState<StarlightPackageType | null>(null);
  const [playerId, setPlayerId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [nickname, setNickname] = useState("");
  const [lookup, setLookup] = useState<"idle" | "loading" | "found" | "failed">("idle");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fallbackLink, setFallbackLink] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    const token = await getFreshAuthToken();
    if (!token) return;
    setLoadingOrders(true);
    try {
      const res = await merchantListStarlightOrdersApi(token);
      if (Array.isArray(res?.orders)) setOrders(res.orders);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openForm = (pkg: StarlightPackageType) => {
    setSelected(pkg);
    setPlayerId("");
    setZoneId("");
    setNickname("");
    setLookup("idle");
    setQuantity(1);
    setNote("");
    setFallbackLink(null);
  };

  // Auto-fill the in-game nickname from the ID (same Fazer validator used at checkout); manual entry stays possible.
  // MLBB needs both ID and Zone ID; auto-lookup (on blur) waits for both, the button explains what's missing.
  const lookupNickname = async (manual = false) => {
    const id = playerId.replace(/\s+/g, "");
    const zone = zoneId.replace(/\s+/g, "");
    if (lookup === "loading") return;
    if (!/^\d{3,32}$/.test(id) || !/^\d{1,10}$/.test(zone)) {
      if (manual) toast({ title: "اكتب ID اللاعب و Zone ID الأول عشان نجيب الاسم" });
      return;
    }
    setLookup("loading");
    try {
      const res = await validatePlayerApi(id, zone, "mlbb");
      if (res?.valid && res.username) {
        setNickname(res.username);
        setLookup("found");
      } else {
        setLookup("failed");
      }
    } catch {
      setLookup("failed");
    }
  };

  const submit = async () => {
    if (!selected) return;
    const cleanId = playerId.replace(/\s+/g, "");
    if (!/^\d{3,32}$/.test(cleanId)) {
      toast({
        title: "ID اللاعب غير صحيح",
        description: "اكتب ID اللاعب بالأرقام فقط",
        variant: "destructive",
      });
      return;
    }
    const token = await getFreshAuthToken();
    if (!token) {
      toast({ title: "انتهت الجلسة", description: "سجّل الدخول مرة أخرى", variant: "destructive" });
      return;
    }
    // Open the tab synchronously (inside the click) so mobile browsers don't block it as a popup.
    const waWindow = window.open("about:blank", "_blank");
    setSubmitting(true);
    try {
      const res = await merchantCreateStarlightOrderApi(token, {
        package_type: selected,
        player_id: cleanId,
        zone_id: zoneId.replace(/\s+/g, "") || undefined,
        nickname: nickname.trim() || undefined,
        quantity,
        merchant_note: note.trim() || undefined,
      });
      if (!res?.success || !res.order) throw new Error(res?.error || "تعذر تسجيل الطلب");
      const url = buildStarlightWhatsAppUrl(res.order);
      if (waWindow && !waWindow.closed) {
        waWindow.location.href = url;
        setSelected(null);
      } else {
        setFallbackLink(url);
      }
      toast({
        title: "تم تسجيل الطلب ✅",
        description: `رقم الطلب ${res.order.order_ref}، أرسله للإدارة على واتساب لإتمام الدفع.`,
      });
      void loadOrders();
    } catch (e: any) {
      waWindow?.close();
      toast({
        title: "فشل الحجز",
        description: e?.message || "حاول مرة أخرى",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-card p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-bold flex items-center gap-2 text-sm sm:text-base">
            <Gift className="w-4 h-4 text-amber-400" /> باقات ستار لايت (حجز عبر واتساب)
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            يتم تسجيل الطلب ثم يفتح واتساب الإدارة لإتمام الدفع. التنفيذ خلال 8-10 أيام.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(Object.keys(STARLIGHT_PACKAGES) as StarlightPackageType[]).map((key) => {
          const pkg = STARLIGHT_PACKAGES[key];
          const style = CARD_STYLES[key];
          const Icon = style.icon;
          return (
            <div
              key={key}
              className={`rounded-xl border ${style.border} bg-gradient-to-br ${style.bg} p-4 flex flex-col gap-3`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`h-11 w-11 shrink-0 rounded-xl bg-black/30 border ${style.border} flex items-center justify-center`}
                >
                  <Icon className={`w-6 h-6 ${style.accent}`} />
                </div>
                <div className="min-w-0">
                  <div className={`font-extrabold ${style.accent}`} dir="ltr">
                    {pkg.name}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{pkg.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    مدة التنفيذ: {pkg.timeline} • السعر بالاتفاق مع الإدارة
                  </p>
                </div>
              </div>
              <Button
                onClick={() => openForm(key)}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                <MessageCircle className="w-4 h-4" /> احجز عبر واتساب
              </Button>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-bold text-slate-200">طلبات ستار لايت الخاصة بك</h3>
          <button
            onClick={() => void loadOrders()}
            className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
            disabled={loadingOrders}
          >
            <RefreshCw className={`w-3 h-3 ${loadingOrders ? "animate-spin" : ""}`} /> تحديث
          </button>
        </div>
        {orders.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-3 text-center">
            لا توجد طلبات ستار لايت بعد.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-auto">
            {orders.map((o) => {
              const status = getStarlightStatus(o.status);
              return (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-card px-3 py-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-100" dir="ltr">
                      {STARLIGHT_PACKAGES[o.package_type]?.name ?? o.package_type} ×{o.quantity}
                    </div>
                    <div className="text-slate-400 font-mono" dir="ltr">
                      {o.order_ref} • ID {o.player_id}
                      {o.zone_id ? ` (${o.zone_id})` : ""}
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${status.className}`}
                    >
                      {status.label}
                    </span>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {new Date(o.created_at).toLocaleDateString("ar-EG")}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && !submitting && setSelected(null)}
      >
        <DialogContent className="bg-card border-slate-700 text-slate-100" dir="rtl">
          <DialogHeader className="text-right sm:text-right">
            <DialogTitle className="text-foreground">
              حجز <span dir="ltr">{selected ? STARLIGHT_PACKAGES[selected].name : ""}</span>
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">
              هيتسجل الطلب عندنا وبعدها يفتح واتساب الإدارة برسالة جاهزة فيها كل البيانات.
            </DialogDescription>
          </DialogHeader>

          {fallbackLink ? (
            <div className="space-y-3 pt-2">
              <p className="text-xs text-slate-300">
                تم تسجيل الطلب. اضغط على الزر لفتح واتساب وإرسال الطلب للإدارة:
              </p>
              <a
                href={fallbackLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSelected(null)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 text-sm"
              >
                <ExternalLink className="w-4 h-4" /> فتح واتساب
              </a>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-slate-300">ID اللاعب *</label>
                  <Input
                    inputMode="numeric"
                    dir="ltr"
                    value={playerId}
                    onChange={(e) => {
                      setPlayerId(e.target.value);
                      setLookup("idle");
                    }}
                    onBlur={() => void lookupNickname()}
                    placeholder="123456789"
                    className="mt-1 bg-slate-900 border-slate-700 text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300">Zone ID</label>
                  <Input
                    inputMode="numeric"
                    dir="ltr"
                    value={zoneId}
                    onChange={(e) => {
                      setZoneId(e.target.value);
                      setLookup("idle");
                    }}
                    onBlur={() => void lookupNickname()}
                    placeholder="اختياري"
                    className="mt-1 bg-slate-900 border-slate-700 text-foreground"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                  <span>Nickname (اسم اللاعب)</span>
                  {lookup === "loading" && (
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" /> جاري جلب الاسم...
                    </span>
                  )}
                  {lookup === "found" && (
                    <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> تم التحقق من الحساب
                    </span>
                  )}
                  {lookup === "failed" && (
                    <span className="text-[10px] text-amber-400">تعذر جلب الاسم، اكتبه يدوياً</span>
                  )}
                </label>
                <div className="flex gap-2 mt-1">
                  <Input
                    dir="ltr"
                    value={nickname}
                    maxLength={64}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="يتملى تلقائي من الـ ID"
                    className="bg-slate-900 border-slate-700 text-foreground"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void lookupNickname(true)}
                    disabled={lookup === "loading"}
                    className="border-slate-700 bg-slate-800 text-slate-200 shrink-0"
                  >
                    تحقق
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">Amount (الكمية)</label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  dir="ltr"
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.min(100, Math.max(1, Number(e.target.value) || 1)))
                  }
                  className="mt-1 bg-slate-900 border-slate-700 text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-300">ملاحظات (اختياري)</label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  className="mt-1 w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-foreground outline-none focus:border-amber-400"
                />
              </div>
              <Button
                onClick={() => void submit()}
                disabled={submitting}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MessageCircle className="w-4 h-4" />
                )}
                تسجيل الطلب وفتح واتساب
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
