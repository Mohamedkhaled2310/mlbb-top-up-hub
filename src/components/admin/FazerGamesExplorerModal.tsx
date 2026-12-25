import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Gamepad2, Loader2, RefreshCw, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { CopyButton } from "../CopyButton";
import { adminExploreFazerTopupsApi } from "../../lib/api-client";
import { getFreshAuthToken } from "../../lib/store/useStore";

interface FazerTopupCategory {
  category_id: string;
  name: string;
  note: string | null;
  imageurl: string | null;
  supported_in_store: string | null;
  supports_validate_id: boolean;
}

export function FazerGamesExplorerModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<FazerTopupCategory[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "new" | "active" | "validate">("new");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getFreshAuthToken();
      if (!token) {
        setError("انتهت صلاحية الجلسة");
        return;
      }
      const res = await adminExploreFazerTopupsApi(token);
      if (!res?.ok) {
        setError(res?.message || res?.error || "تعذر جلب قائمة الألعاب من FazerCards API");
        return;
      }
      setItems(Array.isArray(res.categories) ? res.categories : []);
    } catch (e: any) {
      setError(e?.message || "تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && items.length === 0 && !loading) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const counts = useMemo(() => {
    let active = 0;
    let newGames = 0;
    let validate = 0;
    for (const c of items) {
      if (c.supported_in_store) active++;
      else newGames++;
      if (c.supports_validate_id) validate++;
    }
    return { all: items.length, active, newGames, validate };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((c) => {
      if (filter === "new" && c.supported_in_store) return false;
      if (filter === "active" && !c.supported_in_store) return false;
      if (filter === "validate" && !c.supports_validate_id) return false;
      if (!q) return true;
      return `${c.name} ${c.category_id} ${c.note || ""}`.toLowerCase().includes(q);
    });
  }, [items, query, filter]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir="rtl"
        className="max-w-3xl bg-card border-border text-foreground rounded-2xl max-h-[88vh] flex flex-col p-4 sm:p-5"
      >
        <DialogHeader className="pb-2 border-b border-border">
          <div className="flex items-center justify-between gap-2 pe-6">
            <DialogTitle className="text-base sm:text-lg font-black flex items-center gap-2">
              <Gamepad2 className="h-5 w-5 text-cyan-400" />
              <span>مستكشف ألعاب FazerCards API</span>
              {items.length > 0 && (
                <span className="rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 text-xs font-mono text-cyan-400">
                  {items.length} قسم
                </span>
              )}
            </DialogTitle>
            <Button size="sm" variant="outline" onClick={load} disabled={loading} className="h-8 text-xs gap-1">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> تحديث
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground text-right">
            يعرض جميع ألعاب الشحن المباشر المتاحة في حساب FazerCards الخاص بك — انسخ الـ <code className="font-mono">category_id</code> لأي لعبة تريد إضافتها للمتجر.
          </p>
        </DialogHeader>

        <div className="space-y-3 pt-2 flex-1 overflow-hidden flex flex-col">
          {/* Search + filter tabs */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم اللعبة أو category_id..."
                className="w-full rounded-xl border border-border bg-muted/50 pr-9 pl-8 py-2 text-xs text-foreground outline-none focus:border-primary"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {[
                { id: "new" as const, label: `جديدة (${counts.newGames})` },
                { id: "all" as const, label: `الكل (${counts.all})` },
                { id: "active" as const, label: `مفعّلة (${counts.active})` },
                { id: "validate" as const, label: `تحقق ID (${counts.validate})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setFilter(t.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                    filter === t.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto space-y-2 pe-1">
            {loading && items.length === 0 ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-muted-foreground text-xs">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span>جاري استعلام جميع الألعاب من FazerCards API...</span>
              </div>
            ) : error ? (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-400 text-center">
                {error}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">لا توجد ألعاب مطابقة للبحث.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filtered.map((c) => (
                  <div
                    key={c.category_id}
                    className="rounded-xl border border-border bg-muted/30 hover:border-primary/40 p-2.5 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {c.imageurl ? (
                        <img
                          src={c.imageurl}
                          alt=""
                          loading="lazy"
                          className="h-10 w-10 rounded-lg object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-muted border border-border flex items-center justify-center shrink-0">
                          <Gamepad2 className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">{c.name}</div>
                        <div className="text-[10px] font-mono text-muted-foreground truncate" dir="ltr">
                          {c.category_id}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {c.supported_in_store ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 px-1.5 py-0.2 text-[9px] font-bold">
                              <CheckCircle2 className="h-2.5 w-2.5" /> مفعّلة ({c.supported_in_store})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.2 text-[9px] font-bold">
                              <Sparkles className="h-2.5 w-2.5" /> متاحة للإضافة
                            </span>
                          )}
                          {c.supports_validate_id && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 px-1.5 py-0.2 text-[9px] font-bold">
                              <ShieldCheck className="h-2.5 w-2.5" /> تحقق ID
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <CopyButton text={c.category_id} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
