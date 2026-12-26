import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown } from "lucide-react";
import { STORE_GAMES, type GameItem } from "../lib/games";
import genericGems from "../assets/icons/generic-gems.webp";

export type { GameItem };

interface GamesSectionProps {
  selectedGameId?: string | null;
  onSelectGame?: (gameId: string) => void;
  packageCounts?: Record<string, number>;
  getGameHref?: (gameId: string) => string;
  games?: GameItem[];
  hideHeader?: boolean;
  pageSize?: number;
}

export function GamesSection({
  selectedGameId = null,
  onSelectGame,
  packageCounts,
  getGameHref,
  games = STORE_GAMES,
  hideHeader = false,
  pageSize = 12,
}: GamesSectionProps) {
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const hasMore = visibleCount < games.length;
  const visibleGames = games.slice(0, visibleCount);

  useEffect(() => {
    if (!hasMore) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(games.length, prev + pageSize));
        }
      },
      { rootMargin: "320px 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, games.length, pageSize]);

  const handleGameClick = (gameId: string) => {
    onSelectGame?.(gameId);
  };

  return (
    <section
      id="games-section"
      className="space-y-4 scroll-mt-20"
      aria-labelledby={hideHeader ? undefined : "games-heading"}
      aria-label={hideHeader ? "شحن الألعاب" : undefined}
    >
      {!hideHeader && (
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="games-heading" className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
              شحن الألعاب
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">اختر لعبتك لعرض الباقات واشحن بأفضل الأسعار وتسليم فوري</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            الشحن الآلي نشط
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {visibleGames.map((game, idx) => {
          const isSelected = Boolean(selectedGameId && selectedGameId === game.id);
          const pkgCount = packageCounts?.[game.id];
          const href = getGameHref?.(game.id);

          const cardStyle: React.CSSProperties = {
            animationDelay: `${(idx % pageSize) * 40}ms`,
            ...(isSelected
              ? {
                  boxShadow: `0 0 0 2px var(--background), 0 0 0 4px ${game.ringColor}, 0 18px 40px -18px ${game.ringColor}`,
                }
              : {}),
          };

          const cardClassName = `animate-meto-card meto-glow-card meto-shine group relative flex flex-col overflow-hidden rounded-2xl bg-card border border-border cursor-pointer transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985] text-right ${
            isSelected ? "-translate-y-1" : "hover:-translate-y-1.5 hover:border-primary/40 hover:shadow-[var(--shadow-card)]"
          }`;

          const cardBody = (
            <>
              {/* Banner: brand gradient + character art */}
              <div className="relative aspect-[16/11] w-full overflow-hidden" style={{ background: game.bannerGradient }}>
                <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-80" />
                <img
                  src={game.coverImage}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    if (e.currentTarget.src !== genericGems) {
                      e.currentTarget.src = genericGems;
                    }
                  }}
                  className="absolute inset-y-0 left-0 h-full w-[68%] object-cover object-[center_20%] transition-transform duration-500 group-hover:scale-[1.06]"
                  style={{
                    WebkitMaskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                    maskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                  }}
                />
                <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

                {isSelected && (
                  <span className="absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-emerald-600 shadow-lg">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                )}

                <div className="absolute bottom-2 right-2.5 left-2.5 sm:bottom-3 sm:right-3 text-right" dir="ltr">
                  <span className="block text-[8px] sm:text-[10px] font-semibold uppercase tracking-widest text-white/75">
                    {game.publisher}
                  </span>
                  <span className="block -skew-x-6 font-black italic text-white text-[15px] sm:text-xl leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]">
                    {game.bannerTitle}
                  </span>
                </div>
              </div>

              {/* Info strip */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
                <div className="min-w-0">
                  <h3 className="text-[11px] sm:text-sm font-bold text-foreground line-clamp-1">{game.name}</h3>
                  <p className="text-[10px] sm:text-xs text-muted-foreground line-clamp-1">{game.subtitle}</p>
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  {typeof pkgCount === "number" && (
                    <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-secondary-foreground">
                      {pkgCount} باقة
                    </span>
                  )}
                  <span
                    className={`hidden sm:inline-flex items-center gap-0.5 text-[11px] font-bold transition-transform ${
                      isSelected ? "text-emerald-600 dark:text-emerald-400" : "text-primary group-hover:-translate-x-0.5"
                    }`}
                  >
                    {isSelected ? "مختارة" : "عرض الباقات"}
                    <ArrowLeft className="h-3 w-3" />
                  </span>
                </div>
              </div>
            </>
          );

          if (href) {
            return (
              <a
                key={game.id}
                href={href}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    handleGameClick(game.id);
                  }
                }}
                style={cardStyle}
                className={cardClassName}
              >
                {cardBody}
              </a>
            );
          }

          return (
            <div
              key={game.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => handleGameClick(game.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleGameClick(game.id);
                }
              }}
              style={cardStyle}
              className={cardClassName}
            >
              {cardBody}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => Math.min(games.length, prev + pageSize))}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card hover:border-primary/50 hover:text-primary px-4 py-2 text-xs font-bold text-muted-foreground transition-colors shadow-sm"
          >
            <span>عرض المزيد من الألعاب ({games.length - visibleCount} متبقي)</span>
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}
