import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Gamepad2, Loader2, Search, Sparkles, X, Zap } from "lucide-react";
import type { GameItem } from "../../lib/games";
import { DIGITAL_SERVICES } from "../ServicesHubSection";
import type { TopUpPackage } from "../../types/store";
import { formatDecimals3 } from "../../lib/pricing";
import { searchStorePackagesApi } from "../../lib/api-client";

interface QuickSearchSpotlightProps {
  games: GameItem[];
  packages: TopUpPackage[];
  getDisplayPrice: (pkg: TopUpPackage) => number;
  onQuickAdd?: (pkg: TopUpPackage) => void;
  /** When true, fetches matching packages on-demand from /api/store/search so homepage stays tiny. */
  remoteSearch?: boolean;
}

export function QuickSearchSpotlight({
  games,
  packages,
  getDisplayPrice,
  onQuickAdd,
  remoteSearch = false,
}: QuickSearchSpotlightProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [remotePackages, setRemotePackages] = useState<TopUpPackage[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!remoteSearch) return;
    const q = query.trim();
    if (q.length < 2) {
      setRemotePackages([]);
      setSearchingRemote(false);
      return;
    }
    const controller = new AbortController();
    setSearchingRemote(true);
    const timer = setTimeout(() => {
      searchStorePackagesApi(q, 6, controller.signal)
        .then((res) => {
          if (res?.success && Array.isArray(res.packages)) {
            setRemotePackages(res.packages);
          }
        })
        .catch(() => {})
        .finally(() => setSearchingRemote(false));
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, remoteSearch]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { games: [], services: [], packages: [] };

    const matchedGames = games
      .filter((g) =>
        `${g.name} ${g.bannerTitle} ${g.subtitle} ${g.publisher} ${g.id}`.toLowerCase().includes(q),
      )
      .slice(0, 4);

    const matchedServices = DIGITAL_SERVICES.filter((s) =>
      `${s.title} ${s.bannerTitle} ${s.subtitle} ${s.publisher} ${s.id}`.toLowerCase().includes(q),
    ).slice(0, 4);

    const matchedPackages = remoteSearch
      ? remotePackages.slice(0, 6)
      : packages
          .filter((p) => {
            if (!p.active) return false;
            const hay = `${p.name} ${p.gameId || ""} ${p.currencyName || ""} ${p.category || ""}`.toLowerCase();
            return hay.includes(q);
          })
          .slice(0, 6);

    return { games: matchedGames, services: matchedServices, packages: matchedPackages };
  }, [query, games, packages, remoteSearch, remotePackages]);

  const totalMatches = results.games.length + results.services.length + results.packages.length;

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl mx-auto">
      <div className="relative flex items-center rounded-2xl border border-border bg-card/95 backdrop-blur-xl shadow-lg shadow-black/5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 transition-all">
        <Search className="h-4 w-4 sm:h-5 sm:w-5 text-primary ms-3.5 shrink-0" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="ابحث عن لعبة، باقة (مثال: Weekly Pass، 660 UC، تليجرام، Steam)..."
          aria-label="بحث سريع في المتجر"
          className="w-full bg-transparent px-3 py-3 sm:py-3.5 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="مسح البحث"
            className="me-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Live Dropdown Results */}
      {open && query.trim().length > 0 && (
        <div className="absolute top-[52px] sm:top-[58px] inset-x-0 z-50 rounded-2xl border border-border bg-card/98 backdrop-blur-xl shadow-2xl overflow-hidden animate-meto-card">
          {totalMatches === 0 ? (
            <div className="p-6 text-center text-xs sm:text-sm text-muted-foreground flex items-center justify-center gap-2">
              {searchingRemote ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>جاري البحث في الباقات...</span>
                </>
              ) : (
                <span>
                  لا توجد نتائج مطابقة لـ <b className="text-foreground">"{query}"</b> — جرّب اسم لعبة أو خدمة أخرى.
                </span>
              )}
            </div>
          ) : (
            <div className="max-h-[380px] overflow-y-auto divide-y divide-border/70">
              {results.games.length > 0 && (
                <div className="p-2.5 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Gamepad2 className="h-3 w-3 text-primary" /> الألعاب
                  </div>
                  {results.games.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void navigate({ to: "/games/$gameId", params: { gameId: g.id } });
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 hover:bg-muted transition-colors text-right"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={g.coverImage}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover shrink-0 border border-border"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-foreground truncate">{g.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{g.subtitle}</div>
                        </div>
                      </div>
                      <ArrowLeft className="h-4 w-4 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {results.services.length > 0 && (
                <div className="p-2.5 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Zap className="h-3 w-3 text-primary" /> الخدمات الرقمية
                  </div>
                  {results.services.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void navigate({ to: "/services/$serviceId", params: { serviceId: s.id } });
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 hover:bg-muted transition-colors text-right"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={s.coverImage}
                          alt=""
                          className="h-9 w-9 rounded-lg object-cover shrink-0 border border-border"
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-foreground truncate">{s.title}</div>
                          <div className="text-[11px] text-muted-foreground truncate">{s.subtitle}</div>
                        </div>
                      </div>
                      <ArrowLeft className="h-4 w-4 text-primary shrink-0" />
                    </button>
                  ))}
                </div>
              )}

              {results.packages.length > 0 && (
                <div className="p-2.5 space-y-1">
                  <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-primary" /> باقات الشحن
                  </div>
                  {results.packages.map((p) => {
                    const price = getDisplayPrice(p);
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-muted transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            void navigate({ to: "/games/$gameId", params: { gameId: p.gameId || "mlbb" } });
                          }}
                          className="min-w-0 flex-1 text-right"
                        >
                          <div className="text-xs sm:text-sm font-bold text-foreground truncate">{p.name}</div>
                          <div className="text-[10px] text-muted-foreground uppercase font-mono">
                            {p.gameId || "mlbb"} • {(Array.isArray(p.regions) && p.regions[0]) || "global"}
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs sm:text-sm font-black font-mono text-primary">
                            {formatDecimals3(price)} <span className="text-[10px] font-sans text-muted-foreground">ج.م</span>
                          </span>
                          {onQuickAdd && (
                            <button
                              type="button"
                              onClick={() => {
                                onQuickAdd(p);
                                setOpen(false);
                              }}
                              className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground hover:bg-primary/90 active:scale-95 transition-all"
                            >
                              + أضف
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
