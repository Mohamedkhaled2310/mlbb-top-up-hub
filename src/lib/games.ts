import mlbbArt from "../assets/art/mlbb-hero.webp";
import pubgArt from "../assets/art/pubg-hero.webp";
import freefireArt from "../assets/art/freefire-hero.webp";
import hokArt from "../assets/art/hok-hero.webp";
import genericGems from "../assets/icons/generic-gems.webp";
import type { TopupCatalogGame, TopUpPackage } from "../types/store";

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
  /** Short currency label shown on package cards */
  currency: string;
  coverImage: string;
  /** Banner gradient, fixed in both themes so the art always sits on its brand colour */
  bannerGradient: string;
  /** Ring colour used when the game is selected */
  ringColor: string;
  description: string;
  idLabel: string;
  idPlaceholder: string;
  needsZone: boolean;
  zoneLabel?: string;
  zonePlaceholder?: string;
  guideTitle: string;
  defaultRegion: string;
  isDynamic?: boolean;
}

export const STORE_GAMES: GameItem[] = [
  {
    id: "mlbb",
    name: "Mobile Legends: Bang Bang",
    bannerTitle: "Mobile Legends",
    subtitle: "جواهر وبطاقات ويكلي وعروض دبل",
    publisher: "Moonton",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Diamonds & Passes",
    currency: "جوهرة",
    coverImage: mlbbArt,
    bannerGradient: "linear-gradient(120deg, #f97316 0%, #ea580c 45%, #9a3412 100%)",
    ringColor: "#f97316",
    description:
      "المتجر الرسمي المعتمد لشحن جواهر MLBB وبطاقات الويكلي وعروض الدبل x2 المزدوجة مباشرة إلى حسابك خلال ثوانٍ.",
    idLabel: "معرف اللاعب (User ID)",
    idPlaceholder: "مثال: 12345678",
    needsZone: true,
    zoneLabel: "رقم السيرفر (Zone ID)",
    zonePlaceholder: "مثال: 2024",
    guideTitle: "أين أجد الـ User ID والـ Zone ID؟",
    defaultRegion: "global",
  },
  {
    id: "pubg",
    name: "PUBG Mobile (ببجي موبايل)",
    bannerTitle: "PUBG Mobile",
    subtitle: "شحن شدات UC الرسمية والرويال باس",
    publisher: "Tencent Games",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Unknown Cash (UC)",
    currency: "UC",
    coverImage: pubgArt,
    bannerGradient: "linear-gradient(120deg, #3b82f6 0%, #1d4ed8 45%, #172554 100%)",
    ringColor: "#3b82f6",
    description:
      "شحن شدات ببجي موبايل (UC) الرسمية العالمية والكورية بأفضل أسعار السوق للتجار والزبائن بالـ Character ID.",
    idLabel: "معرف اللاعب (Character ID)",
    idPlaceholder: "مثال: 5123456789",
    needsZone: false,
    guideTitle: "كيف أجد Character ID؟",
    defaultRegion: "global",
  },
  {
    id: "freefire",
    name: "Free Fire (فري فاير)",
    bannerTitle: "Free Fire",
    subtitle: "شحن جواهر فري فاير والعضويات",
    publisher: "Garena",
    statusText: "شحن فوري بالـ ID",
    currencyName: "Garena Diamonds",
    currency: "جوهرة",
    coverImage: freefireArt,
    bannerGradient: "linear-gradient(120deg, #8b5cf6 0%, #6d28d9 45%, #2e1065 100%)",
    ringColor: "#8b5cf6",
    description:
      "شحن جواهر فري فاير بالـ Player ID فوري لحسابات الشرق الأوسط وسيرفرات أفريقيا بتخفيضات وعضويات حصرية.",
    idLabel: "معرف اللاعب (Player ID)",
    idPlaceholder: "مثال: 1234567890",
    needsZone: false,
    guideTitle: "كيف أجد Player ID؟",
    defaultRegion: "mena",
  },
  {
    id: "hok",
    name: "Honor of Kings (أونر أوف كينجز)",
    bannerTitle: "Honor of Kings",
    subtitle: "توكنز وباقات الشحن وتذاكر الأبطال",
    publisher: "Level Infinite",
    statusText: "شحن فوري بالمعرف",
    currencyName: "Tokens",
    currency: "Tokens",
    coverImage: hokArt,
    bannerGradient: "linear-gradient(120deg, #e11d48 0%, #be123c 45%, #4c0519 100%)",
    ringColor: "#e11d48",
    description: "باقات شحن توكنز Honor of Kings الرسمية وبطاقات التحدي الأسبوعية بالمعرف مباشرة.",
    idLabel: "معرف اللاعب (Player ID)",
    idPlaceholder: "مثال: 987654321",
    needsZone: false,
    guideTitle: "كيف أجد Player ID؟",
    defaultRegion: "global",
  },
];

const DYNAMIC_THEMES = [
  { gradient: "linear-gradient(120deg, #06b6d4 0%, #0284c7 45%, #0c4a6e 100%)", ring: "#06b6d4" },
  { gradient: "linear-gradient(120deg, #10b981 0%, #059669 45%, #064e3b 100%)", ring: "#10b981" },
  { gradient: "linear-gradient(120deg, #f59e0b 0%, #d97706 45%, #78350f 100%)", ring: "#f59e0b" },
  { gradient: "linear-gradient(120deg, #ec4899 0%, #db2777 45%, #831843 100%)", ring: "#ec4899" },
  { gradient: "linear-gradient(120deg, #6366f1 0%, #4f46e5 45%, #1e1b4b 100%)", ring: "#6366f1" },
  { gradient: "linear-gradient(120deg, #14b8a6 0%, #0d9488 45%, #134e4a 100%)", ring: "#14b8a6" },
  { gradient: "linear-gradient(120deg, #ef4444 0%, #dc2626 45%, #7f1d1d 100%)", ring: "#ef4444" },
  { gradient: "linear-gradient(120deg, #a855f7 0%, #7e22ce 45%, #3b0764 100%)", ring: "#a855f7" },
  { gradient: "linear-gradient(120deg, #0ea5e9 0%, #0369a1 45%, #082f49 100%)", ring: "#0ea5e9" },
  { gradient: "linear-gradient(120deg, #f43f5e 0%, #be123c 45%, #4c0519 100%)", ring: "#f43f5e" },
];

function prettifyGameId(slug: string): string {
  return slug
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function cleanGameDisplayName(rawName: string): string {
  return (
    rawName
      .replace(
        /\s*\((?:global|mena|auto|brazil|turkey|indonesia|malaysia|philippines|singapore|russia|europe|eu|us|usa|united\s*states|tr|br|id|my|ph|sg|ru|th|tw|vn|latam|cis|bd|krjp|my\/sg|my_sg)\)\s*$/i,
        "",
      )
      .trim() || rawName.trim()
  );
}

export function getGameById(gameId: string | undefined | null): GameItem | undefined {
  if (!gameId) return undefined;
  const normalized = gameId.trim().toLowerCase();
  return STORE_GAMES.find((g) => g.id === normalized);
}

/**
 * Returns the 4 flagship games followed by ALL additional top-up games dynamically
 * synced from FazerCards `/api/v2/topups`.
 */
export function buildAllGames(
  packages: TopUpPackage[] = [],
  topupGames: TopupCatalogGame[] = [],
): GameItem[] {
  const knownIds = new Set(STORE_GAMES.map((g) => g.id));
  const extras = new Map<
    string,
    {
      sample?: TopUpPackage;
      name?: string;
      imageurl?: string;
      note?: string;
      needsZone?: boolean;
      defaultRegion?: string;
    }
  >();

  for (const p of packages) {
    if (!p.active) continue;
    const gId = (p.gameId || "mlbb").trim().toLowerCase();
    if (!gId || gId === "config" || knownIds.has(gId)) continue;
    const rawName = typeof p.raw?.["game_display_name"] === "string" ? p.raw["game_display_name"].trim() : "";
    const rawImg = typeof p.raw?.["game_image_url"] === "string" ? p.raw["game_image_url"].trim() : "";
    const rawNote = typeof p.raw?.["game_note"] === "string" ? p.raw["game_note"].trim() : "";
    const needsZone = Boolean(p.raw?.["needs_zone"]);
    const defReg = (Array.isArray(p.regions) && p.regions[0]) || "global";

    const existing = extras.get(gId);
    if (!existing) {
      extras.set(gId, {
        sample: p,
        ...(rawName ? { name: cleanGameDisplayName(rawName) } : {}),
        ...(rawImg ? { imageurl: rawImg } : {}),
        ...(rawNote ? { note: rawNote } : {}),
        ...(needsZone ? { needsZone: true } : {}),
        defaultRegion: defReg,
      });
    } else {
      if (!existing.name && rawName) existing.name = cleanGameDisplayName(rawName);
      if (!existing.imageurl && rawImg) existing.imageurl = rawImg;
      if (!existing.note && rawNote) existing.note = rawNote;
      if (needsZone) existing.needsZone = true;
    }
  }

  for (const tg of topupGames) {
    const gId = (tg.id || "").trim().toLowerCase();
    if (!gId || gId === "config" || knownIds.has(gId)) continue;
    const cleanName = tg.name ? cleanGameDisplayName(tg.name) : "";
    const existing = extras.get(gId);
    if (!existing) {
      extras.set(gId, {
        ...(cleanName ? { name: cleanName } : {}),
        ...(tg.imageurl ? { imageurl: tg.imageurl } : {}),
        ...(tg.note ? { note: tg.note } : {}),
        defaultRegion: "global",
      });
    } else {
      if (!existing.name && cleanName) existing.name = cleanName;
      if (!existing.imageurl && tg.imageurl) existing.imageurl = tg.imageurl;
      if (!existing.note && tg.note) existing.note = tg.note;
    }
  }

  const dynamicItems: GameItem[] = Array.from(extras.entries())
    .sort((a, b) => (a[1].name || a[0]).localeCompare(b[1].name || b[0]))
    .map(([gId, meta], idx) => {
      const theme = DYNAMIC_THEMES[idx % DYNAMIC_THEMES.length]!;
      const displayName = meta.name || prettifyGameId(gId);
      const sample = meta.sample;

      return {
        id: gId,
        name: displayName,
        bannerTitle: displayName.length > 22 ? displayName.slice(0, 22) : displayName,
        subtitle: meta.note || `باقات شحن ${displayName} الفورية`,
        publisher: "Direct Top-Up",
        statusText: "شحن فوري بالمعرف",
        currencyName: sample?.currencyName || "Credits",
        currency: sample?.currencyName || "عملة",
        coverImage: meta.imageurl || genericGems,
        bannerGradient: theme.gradient,
        ringColor: theme.ring,
        description: meta.note || `شحن باقات ${displayName} الرسمية مباشرة إلى حسابك بالمعرف خلال ثوانٍ.`,
        idLabel: "معرف اللاعب (Player ID)",
        idPlaceholder: "أدخل معرف الحساب",
        needsZone: Boolean(meta.needsZone),
        ...(meta.needsZone
          ? { zoneLabel: "رقم السيرفر (Server / Zone ID)", zonePlaceholder: "أدخل رقم السيرفر" }
          : {}),
        guideTitle: "أين أجد معرف اللاعب؟",
        defaultRegion: meta.defaultRegion || "global",
        isDynamic: true,
      };
    });

  return [...STORE_GAMES, ...dynamicItems];
}

export function resolveGameItem(
  gameId: string | undefined | null,
  packages: TopUpPackage[] = [],
  topupGames: TopupCatalogGame[] = [],
): GameItem | undefined {
  if (!gameId) return undefined;
  const fixed = getGameById(gameId);
  if (fixed) return fixed;
  const normalized = gameId.trim().toLowerCase();
  return buildAllGames(packages, topupGames).find((g) => g.id === normalized);
}
