import React from "react";
import mlbbArt from "../assets/art/mlbb-hero.webp";
import pubgArt from "../assets/art/pubg-hero.webp";
import freefireArt from "../assets/art/freefire-hero.webp";
import hokArt from "../assets/art/hok-hero.webp";
import { Zap, ArrowLeft, Check } from "lucide-react";

export interface GameItem {
  id: string;
  /** Full display name (Arabic + Latin) used in lists and tests */
  name: string;
  /** Short Latin title painted on the banner */
  bannerTitle: string;
  subtitle: string;
  publisher: string;
  statusText: string;
  currencyName: string;
  coverImage: string;
  /** Banner gradient, fixed in both themes so the art always sits on its brand colour */
  bannerGradient: string;
  /** Ring colour used when the game is selected */
  ringColor: string;
  description: string;
}

interface GamesSectionProps {
  selectedGameId?: string;
  onSelectGame?: (gameId: string) => void;
  packageCounts?: Record<string, number>;
}

const STORE_GAMES: GameItem[] = [
  {
    id: "mlbb",
    name: "Mobile Legends: Bang Bang",
    bannerTitle: "Mobile Legends",
    subtitle: "جواهر وبطاقات ويكلي وعروض دبل",
    publisher: "Moonton",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Diamonds & Passes",
    coverImage: mlbbArt,
    bannerGradient: "linear-gradient(120deg, #f97316 0%, #ea580c 45%, #9a3412 100%)",
    ringColor: "#f97316",
    description: "المتجر الرسمي المعتمد لشحن جواهر MLBB وبطاقات الويكلي وعروض الدبل x2 المزدوجة مباشرة إلى حسابك خلال ثوانٍ.",
  },
  {
    id: "pubg",
    name: "PUBG Mobile (ببجي موبايل)",
    bannerTitle: "PUBG Mobile",
    subtitle: "شحن شدات UC الرسمية والرويال باس",
    publisher: "Tencent Games",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Unknown Cash (UC)",
    coverImage: pubgArt,
    bannerGradient: "linear-gradient(120deg, #3b82f6 0%, #1d4ed8 45%, #172554 100%)",
    ringColor: "#3b82f6",
    description: "شحن شدات ببجي موبايل (UC) الرسمية العالمية والكورية بأفضل أسعار السوق للتجار والزبائن بالـ Character ID.",
  },
  {
    id: "freefire",
    name: "Free Fire (فري فاير)",
    bannerTitle: "Free Fire",
    subtitle: "شحن جواهر فري فاير والعضويات",
    publisher: "Garena",
    statusText: "شحن فوري بالـ ID",
    currencyName: "Garena Diamonds",
    coverImage: freefireArt,
    bannerGradient: "linear-gradient(120deg, #8b5cf6 0%, #6d28d9 45%, #2e1065 100%)",
    ringColor: "#8b5cf6",
    description: "شحن جواهر فري فاير بالـ Player ID فوري لحسابات الشرق الأوسط وسيرفرات أفريقيا بتخفيضات وعضويات حصرية.",
  },
  {
    id: "hok",
    name: "Honor of Kings (أونر أوف كينجز)",
    bannerTitle: "Honor of Kings",
    subtitle: "توكنز وباقات الشحن وتذاكر الأبطال",
    publisher: "Level Infinite",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Tokens",
    coverImage: hokArt,
    bannerGradient: "linear-gradient(120deg, #e11d48 0%, #be123c 45%, #4c0519 100%)",
    ringColor: "#e11d48",
    description: "باقات شحن توكنز Honor of Kings الرسمية وبطاقات التحدي الأسبوعية بالمعرف مباشرة.",
  },
];

export function GamesSection({ selectedGameId = "mlbb", onSelectGame, packageCounts }: GamesSectionProps) {
  const handleGameClick = (gameId: string) => {
    onSelectGame?.(gameId);
    setTimeout(() => {
      const elem = document.getElementById("packages-section") || document.getElementById("player-input-card");
      elem?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  return (
    <section className="space-y-4" aria-labelledby="games-heading">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="games-heading" className="text-lg sm:text-2xl font-black text-foreground tracking-tight">
            شحن الألعاب
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">اختر لعبتك واشحن بأفضل الأسعار وتسليم فوري</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[10px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
          الشحن الآلي نشط
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {STORE_GAMES.map((game, idx) => {
          const isSelected = selectedGameId === game.id;
          const pkgCount = packageCounts?.[game.id];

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
              style={{
                animationDelay: `${idx * 70}ms`,
                ...(isSelected ? { boxShadow: `0 0 0 2px var(--background), 0 0 0 4px ${game.ringColor}, 0 18px 40px -18px ${game.ringColor}` } : {}),
              }}
              className={`animate-meto-card group relative flex flex-col overflow-hidden rounded-2xl bg-card border border-border cursor-pointer transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.985] ${
                isSelected ? "-translate-y-1" : "hover:-translate-y-1 hover:shadow-[var(--shadow-card)]"
              }`}
            >
              {/* Banner: brand gradient + character art */}
              <div className="relative aspect-[16/11] w-full overflow-hidden" style={{ background: game.bannerGradient }}>
                <div aria-hidden className="absolute inset-0 meto-hero-swirl opacity-80" />
                <img
                  src={game.coverImage}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-y-0 left-0 h-full w-[68%] object-cover object-top transition-transform duration-500 group-hover:scale-[1.06]"
                  style={{
                    WebkitMaskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                    maskImage: "linear-gradient(to right, #000 55%, transparent 100%)",
                  }}
                />
                <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

                <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-white">
                  <Zap className="h-2.5 w-2.5 fill-current" />
                  <span className="truncate max-w-[90px] sm:max-w-none">{game.statusText}</span>
                </span>

                {isSelected && (
                  <span className="absolute top-2 left-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-emerald-600 shadow-lg">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                )}

                <div className="absolute bottom-2 right-2.5 left-2.5 sm:bottom-3 sm:right-3 text-right" dir="ltr">
                  <span className="block text-[8px] sm:text-[10px] font-semibold uppercase tracking-widest text-white/75">{game.publisher}</span>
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
