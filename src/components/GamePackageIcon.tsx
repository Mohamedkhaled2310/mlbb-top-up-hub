import React from "react";
import { PackageCategory } from "../types/store";

import mlbbDiamondSm from "../assets/icons/mlbb-diamond-sm.webp";
import mlbbDiamondMd from "../assets/icons/mlbb-diamond-md.webp";
import mlbbDiamondLg from "../assets/icons/mlbb-diamond-lg.webp";
import mlbbDiamondMega from "../assets/icons/mlbb-diamond-mega.webp";
import mlbbWeeklyPass from "../assets/icons/mlbb-weekly-pass.webp";
import mlbbDouble2x from "../assets/icons/mlbb-double-2x.webp";
import mlbbBundle from "../assets/icons/mlbb-bundle.webp";
import pubgUcCoins from "../assets/icons/pubg-uc-coins.webp";
import pubgUcCrate from "../assets/icons/pubg-uc-crate.webp";
import pubgRoyalePass from "../assets/icons/pubg-royale-pass.webp";
import ffDiamonds from "../assets/icons/ff-diamonds.webp";
import ffMembership from "../assets/icons/ff-membership.webp";
import hokTokens from "../assets/icons/hok-tokens.webp";
import genericGems from "../assets/icons/generic-gems.webp";
import serviceGiftcard from "../assets/icons/service-giftcard.webp";

interface GamePackageIconProps {
  category: PackageCategory;
  diamonds: number;
  bonusDiamonds?: number | undefined;
  gameId?: string | undefined;
  currencyName?: string | undefined;
  imageUrl?: string | null | undefined;
  className?: string | undefined;
  size?: "sm" | "md" | "lg";
}

function resolvePackageIconAsset({
  category,
  diamonds,
  bonusDiamonds,
  gameId = "mlbb",
  currencyName,
}: Pick<GamePackageIconProps, "category" | "diamonds" | "bonusDiamonds" | "gameId" | "currencyName">): {
  src: string;
  glow: string;
  alt: string;
} {
  const g = (gameId || "mlbb").toLowerCase();

  // PUBG Mobile (UC)
  if (g === "pubg" || currencyName === "UC" || currencyName?.includes("UC")) {
    if (category === "weekly_pass") {
      return { src: pubgRoyalePass, glow: "bg-amber-500/25", alt: "PUBG Royale Pass" };
    }
    if (category === "bundles" || diamonds >= 3850) {
      return { src: pubgUcCrate, glow: "bg-amber-500/25", alt: "PUBG UC Crate" };
    }
    return { src: pubgUcCoins, glow: "bg-amber-400/20", alt: "PUBG UC Coins" };
  }

  // Free Fire
  if (g === "freefire") {
    if (category === "weekly_pass") {
      return { src: ffMembership, glow: "bg-rose-500/25", alt: "Free Fire Membership" };
    }
    return { src: ffDiamonds, glow: "bg-rose-500/20", alt: "Free Fire Diamonds" };
  }

  // Honor of Kings
  if (g === "hok") {
    return { src: hokTokens, glow: "bg-amber-500/20", alt: "Honor of Kings Tokens" };
  }

  // Gift cards / Digital vouchers
  if (g === "giftcard" || category === "giftcard") {
    return { src: serviceGiftcard, glow: "bg-fuchsia-500/20", alt: "Gift Card" };
  }

  // Mobile Legends (MLBB) — tiered 3D realistic progression
  if (g === "mlbb") {
    if (category === "weekly_pass") {
      return { src: mlbbWeeklyPass, glow: "bg-purple-500/25", alt: "MLBB Weekly Pass" };
    }
    if (category === "double_diamonds" || (bonusDiamonds && diamonds > 0 && bonusDiamonds >= diamonds)) {
      return { src: mlbbDouble2x, glow: "bg-amber-500/25", alt: "MLBB Double Diamonds 2x" };
    }
    if (category === "bundles") {
      return { src: mlbbBundle, glow: "bg-emerald-500/20", alt: "MLBB Bundle" };
    }
    if (diamonds >= 2000) {
      return { src: mlbbDiamondMega, glow: "bg-cyan-400/25", alt: "MLBB Mega Diamond Chest" };
    }
    if (diamonds >= 400) {
      return { src: mlbbDiamondLg, glow: "bg-cyan-500/20", alt: "MLBB Diamond Pouch" };
    }
    if (diamonds >= 150) {
      return { src: mlbbDiamondMd, glow: "bg-cyan-400/20", alt: "MLBB Diamond Cluster" };
    }
    return { src: mlbbDiamondSm, glow: "bg-cyan-400/20", alt: "MLBB Diamond" };
  }

  // Any other dynamically discovered FazerCards top-up game
  if (category === "weekly_pass") {
    return { src: mlbbWeeklyPass, glow: "bg-purple-500/20", alt: "Game Pass" };
  }
  if (category === "bundles") {
    return { src: mlbbBundle, glow: "bg-emerald-500/20", alt: "Game Bundle" };
  }
  return { src: genericGems, glow: "bg-cyan-400/20", alt: "Game Top-Up" };
}

/**
 * Photorealistic 3D game-art icons for top-up packages & digital services.
 */
export function GamePackageIcon({
  category,
  diamonds,
  bonusDiamonds,
  gameId = "mlbb",
  currencyName,
  imageUrl,
  className = "",
  size = "md",
}: GamePackageIconProps) {
  const sizeClasses = {
    sm: "w-10 h-10 rounded-xl",
    md: "w-12 h-12 rounded-xl",
    lg: "w-20 h-20 rounded-2xl",
  }[size];

  const asset = resolvePackageIconAsset({ category, diamonds, bonusDiamonds, gameId, currencyName });
  const finalSrc = imageUrl || asset.src;

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${sizeClasses} ${className}`}>
      <div aria-hidden className={`absolute -inset-1 rounded-2xl ${asset.glow} blur-md opacity-75 pointer-events-none`} />
      <img
        src={finalSrc}
        alt={asset.alt}
        loading="lazy"
        decoding="async"
        className={`relative z-10 w-full h-full object-cover ${size === "lg" ? "rounded-2xl" : "rounded-xl"} ring-1 ring-white/15 shadow-lg shadow-black/25`}
      />
    </div>
  );
}
